// Private Telegram moderation webhook. Every message and callback is checked against one numeric admin ID.
import { adminClient, readJson } from '../_shared/http.ts';
import { extractToken, safeEqual, sha256Hex } from '../_shared/token.ts';
import { cleanupProposal, drainStorageQueue } from '../_shared/cleanup.ts';

declare const Deno: { env: { get(name: string): string | undefined } };

type Admin = ReturnType<typeof adminClient>;
type Context = {
  report: {
    id: number; proposal_id: string | null; reported_user_id: string | null; reported_url: string | null;
    reason: string; details: string; reporter_contact: string | null;
    status: string; notification_status: string; created_at: string;
  };
  proposal: { id: string; owner_id: string; title: string; template_key: string; status: string; expires_at: string | null } | null;
  ownerId: string | null;
  ownerName: string;
  ownerEmail: string;
  blocked: boolean;
};

const labels: Record<string,string> = {
  illegal: 'Illegal content', harassment: 'Harassment', 'non-consensual': 'Unwanted / non-consensual',
  'minor-safety': 'Child safety', spam: 'Spam', other: 'Other',
};
const esc = (s: unknown): string => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

async function tg(token: string, method: string, payload: Record<string,unknown>) {
  const res = await fetch('https://api.telegram.org/bot'+token+'/'+method,{
    method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(payload),
  });
  const body = await res.json().catch(()=>null);
  if(!res.ok || !body?.ok) throw new Error('Telegram API request failed.');
  return body.result;
}
const send = (token:string,chatId:string|number,text:string,extra:Record<string,unknown>={}) =>
  tg(token,'sendMessage',{chat_id:chatId,text,...extra});

async function context(admin:Admin,id:number):Promise<Context>{
  const {data:r,error}=await admin.from('abuse_reports')
    .select('id,proposal_id,reported_user_id,reported_url,reason,details,reporter_contact,status,notification_status,created_at')
    .eq('id',id).maybeSingle();
  if(error || !r) throw new Error('Report not found.');
  let proposal:Context['proposal']=null;
  if(r.proposal_id){
    const {data:p}=await admin.from('proposals')
      .select('id,owner_id,title,template_key,status,expires_at').eq('id',r.proposal_id).maybeSingle();
    proposal=p as Context['proposal'];
  }
  // Some older reports were saved without a proposal_id. Resolve them from the privately stored URL.
  if(!proposal && r.reported_url){
    const token=extractToken(r.reported_url);
    if(token){
      const {data:p}=await admin.from('proposals')
        .select('id,owner_id,title,template_key,status,expires_at')
        .eq('share_token_hash',await sha256Hex(token)).maybeSingle();
      proposal=p as Context['proposal'];
    }
  }
  const ownerId=(r.reported_user_id ?? proposal?.owner_id ?? null) as string|null;
  let ownerName='', ownerEmail='', blocked=false;
  if(ownerId){
    const {data:profile}=await admin.from('profiles').select('display_name').eq('id',ownerId).maybeSingle();
    const {data:user}=await admin.auth.admin.getUserById(ownerId);
    const {data:block}=await admin.from('user_blocks').select('user_id').eq('user_id',ownerId).maybeSingle();
    ownerName=profile?.display_name ?? ''; ownerEmail=user?.user?.email ?? ''; blocked=!!block;
  }
  return {report:r as Context['report'],proposal,ownerId,ownerName,ownerEmail,blocked};
}
function card(c:Context):string{
  const r=c.report,p=c.proposal;
  return [
    '<b>🚨 ABUSE REPORT #'+r.id+'</b> · <b>'+esc(r.status.toUpperCase())+'</b>',
    '',
    '<b>REPORTED URL</b>',
    r.reported_url ? '<a href="'+esc(r.reported_url)+'">Open reported URL</a>\n<code>'+esc(r.reported_url)+'</code>' : '<i>Not captured on this older report</i>',
    '',
    '<b>REPORT DETAILS</b>',
    '<b>Reason:</b> '+esc(labels[r.reason]??r.reason),
    '<b>Submitted:</b> '+esc(r.created_at),
    '<b>Reporter contact:</b> '+esc(r.reporter_contact||'Not provided'),
    '<b>Additional details:</b> '+esc(r.details||'No extra details'),
    '',
    '<b>CREATOR / PROPOSAL</b>',
    '<b>Creator:</b> '+esc(c.ownerName||'Unknown'),
    '<b>Creator email:</b> '+esc(c.ownerEmail||'Unavailable'),
    '<b>Creator ID:</b> '+esc(c.ownerId||'Not matched'),
    '<b>Proposal:</b> '+esc(p?.title||((r.proposal_id)?'Deleted / unavailable':'No matching proposal')),
    '<b>Proposal ID:</b> '+esc(p?.id||r.proposal_id||'Unavailable'),
    '<b>Template / status:</b> '+esc(p?(p.template_key+' / '+p.status):'Unavailable'),
    '<b>Creator block:</b> '+(c.blocked?'Active':'Not blocked'),
    '<b>Telegram delivery:</b> '+esc(r.notification_status),
  ].join('\n').slice(0,3900);
}
function buttons(id:number,c:Context){
  const rows:Record<string,unknown>[][]=[
    [{text:'📋 Full details',callback_data:'info:'+id}],
  ];
  if(c.report.reported_url) rows.push([{text:'↗ Open reported URL',url:c.report.reported_url}]);
  if(c.proposal){
    if(c.proposal.status==='published') rows.push([
      {text:'⛔ Revoke URL',callback_data:'confirm:revoke:'+id},
      {text:'🗑 Delete proposal',callback_data:'confirm:delete:'+id},
    ]);
    else rows.push([{text:'🗑 Delete proposal',callback_data:'confirm:delete:'+id}]);
  }
  rows.push([
    {text:'🟡 Reviewing',callback_data:'status:reviewing:'+id},
    {text:'✅ Resolve',callback_data:'status:resolved:'+id},
  ]);
  rows.push([{text:'Dismiss',callback_data:'status:dismissed:'+id}]);
  if(c.ownerId) rows.push([{text:c.blocked?'Unblock creator':'Block creator',callback_data:'confirm:'+(c.blocked?'unblock':'block')+':'+id}]);
  return {inline_keyboard:rows};
}
async function status(admin:Admin,id:number,value:'reviewing'|'resolved'|'dismissed',adminId:string){
  const handled=value==='resolved'||value==='dismissed';
  const {error}=await admin.from('abuse_reports').update({
    status:value,handled,handled_by:adminId,handled_at:handled?new Date().toISOString():null,
  }).eq('id',id);
  if(error) throw new Error('Could not update report status.');
}
async function act(admin:Admin,action:'revoke'|'delete'|'block'|'unblock',c:Context,adminId:string):Promise<string>{
  const id=c.report.id, proposalId=c.proposal?.id, ownerId=c.ownerId;
  if(action==='revoke'){
    if(!proposalId||!ownerId) throw new Error('No creator/link is attached to this report.');
    if(c.proposal?.status!=='published') return 'This link is already inactive.';
    const {error}=await admin.rpc('revoke_publication',{p_owner:ownerId,p_proposal:proposalId});
    if(error) throw new Error('Could not revoke link.');
    await cleanupProposal(admin,proposalId);
    const files=await drainStorageQueue(admin,100);
    await status(admin,id,'reviewing',adminId);
    return 'Link revoked. Media files removed: '+files.removed+'; retry queue: '+files.failed+'.';
  }
  if(action==='delete'){
    if(!proposalId) throw new Error('No proposal remains to delete.');
    const {error}=await admin.from('proposals').delete().eq('id',proposalId);
    if(error) throw new Error('Could not delete proposal.');
    const files=await drainStorageQueue(admin,100);
    await status(admin,id,'resolved',adminId);
    return 'Proposal permanently deleted. Media files removed: '+files.removed+'; retry queue: '+files.failed+'.';
  }
  if(!ownerId) throw new Error('No creator account is attached to this report.');
  if(action==='block'){
    const {error}=await admin.from('user_blocks').upsert({
      user_id:ownerId,reason:'Blocked from Telegram moderation for report #'+id,report_id:id,created_by:adminId,
    },{onConflict:'user_id'});
    if(error) throw new Error('Could not block creator account.');
    // Also block future sign-ins (100-year ban); DB policy still protects requests made by existing JWTs.
    const {error:authBanError}=await admin.auth.admin.updateUserById(ownerId,{ban_duration:'876000h'});
    const {data:live,error:listError}=await admin.from('proposals').select('id').eq('owner_id',ownerId).eq('status','published').limit(100);
    if(listError) throw new Error('Account block is active, but link listing failed. Links remain denied by the blocklist.');
    let revoked=0;
    for(const item of live??[]){
      const {error}=await admin.rpc('revoke_publication',{p_owner:ownerId,p_proposal:item.id});
      if(!error){revoked++;await cleanupProposal(admin,item.id);}
    }
    const files=await drainStorageQueue(admin,200);
    await status(admin,id,'reviewing',adminId);
    return 'Creator blocked. '+revoked+'/'+(live?.length??0)+' active links revoked. Every share is denied while blocked. Files removed: '+files.removed+'. '+(authBanError?'Note: Auth sign-in ban failed; platform restrictions remain active.':'Sign-in is also blocked.');
  }
  // Old live links must stay revoked before removing the block, or they would become public again.
  const {data:live,error:listError}=await admin.from('proposals').select('id').eq('owner_id',ownerId).eq('status','published').limit(100);
  if(listError) throw new Error('Could not verify active links; block remains.');
  for(const item of live??[]){
    const {error}=await admin.rpc('revoke_publication',{p_owner:ownerId,p_proposal:item.id});
    if(!error) await cleanupProposal(admin,item.id);
  }
  const {data:remaining,error:checkError}=await admin.from('proposals').select('id').eq('owner_id',ownerId).eq('status','published').limit(1);
  if(checkError||(remaining?.length??0)>0) throw new Error('Some links remain active. The block has been kept.');
  const {error:authUnbanError}=await admin.auth.admin.updateUserById(ownerId,{ban_duration:'none'});
  if(authUnbanError) throw new Error('Could not lift the authentication ban; the platform block remains active.');
  const {error}=await admin.from('user_blocks').delete().eq('user_id',ownerId);
  if(error) throw new Error('Could not remove the platform block.');
  await drainStorageQueue(admin,200);
  await status(admin,id,'reviewing',adminId);
  return 'Creator unblocked. Previous links remain revoked and must be republished.';
}
const ok=()=>new Response('ok',{status:200,headers:{'content-type':'text/plain; charset=utf-8'}});

Deno.serve(async(req)=>{
  if(req.method!=='POST') return new Response('method_not_allowed',{status:405});
  const expected=Deno.env.get('TELEGRAM_WEBHOOK_SECRET')??'';
  const token=Deno.env.get('TELEGRAM_BOT_TOKEN')??'';
  const adminId=Deno.env.get('TELEGRAM_ADMIN_ID')??'';
  const path=new URL(req.url).pathname;

  // One-time setup endpoint. The shared secret is never exposed in a browser URL.
  if(path.endsWith('/setup')){
    const setupSecret=req.headers.get('x-telegram-setup-secret')??'';
    if(expected.length<32||!safeEqual(expected,setupSecret)) return new Response('unauthorized',{status:401});
    const supabaseUrl=(Deno.env.get('SUPABASE_URL')??'').replace(/\/+$/,'');
    if(!token||!supabaseUrl) return new Response('bot_not_configured',{status:503});
    try{
      const result=await tg(token,'setWebhook',{
        url:supabaseUrl+'/functions/v1/moderation-bot',
        secret_token:expected,
        allowed_updates:['message','callback_query'],
      });
      return new Response(JSON.stringify({ok:true,result}),{status:200,headers:{'content-type':'application/json'}});
    }catch(error){
      return new Response(JSON.stringify({ok:false,error:String((error as Error)?.message??error)}),{status:502,headers:{'content-type':'application/json'}});
    }
  }

  const supplied=req.headers.get('x-telegram-bot-api-secret-token')??'';
  if(expected.length<32||!safeEqual(expected,supplied)) return new Response('unauthorized',{status:401});
  if(!token||!/^\d{5,20}$/.test(adminId)) return new Response('bot_not_configured',{status:503});

  const update=await req.json().catch(()=>null);
  if(!update||typeof update!=='object') return ok();
  const admin=adminClient();
  const message=update.message;
  if(message?.from&&String(message.from.id)===adminId&&typeof message.text==='string'){
    const command=message.text.trim().split(/\s+/)[0].split('@')[0];
    if(command==='/start'||command==='/help'){
      await send(token,message.chat.id,'<b>Moderation bot connected.</b>\nUse /pending to list open reports or /report 123 to open a specific report. Destructive actions always require confirmation.',{parse_mode:'HTML'});
    }else if(command==='/pending'){
      const {data,error}=await admin.from('abuse_reports').select('id')
        .in('status',['pending','reviewing']).order('created_at',{ascending:false}).limit(10);
      if(error) await send(token,message.chat.id,'Could not load pending reports.');
      else if(!data?.length) await send(token,message.chat.id,'No pending reports.');
      else for(const row of data){
        const c=await context(admin,Number(row.id));
        await send(token,message.chat.id,card(c),{parse_mode:'HTML',disable_web_page_preview:true,reply_markup:buttons(c.report.id,c)});
      }
    }else if(command==='/report'){
      const id=Number(message.text.trim().split(/\s+/)[1]);
      if(!Number.isSafeInteger(id)||id<1) await send(token,message.chat.id,'Usage: /report 123');
      else{
        const c=await context(admin,id);
        await send(token,message.chat.id,card(c),{parse_mode:'HTML',disable_web_page_preview:true,reply_markup:buttons(c.report.id,c)});
      }
    }
    return ok();
  }
  const cb=update.callback_query;
  if(!cb||String(cb.from?.id)!==adminId) return ok();
  await tg(token,'answerCallbackQuery',{callback_query_id:cb.id}).catch(()=>null);
  const value=String(cb.data??'');
  const chat=cb.message?.chat?.id, msg=cb.message?.message_id;
  const info=/^info:(\d+)$/.exec(value);
  const change=/^status:(reviewing|resolved|dismissed):(\d+)$/.exec(value);
  const confirm=/^confirm:(revoke|delete|block|unblock):(\d+)$/.exec(value);
  const execute=/^do:(revoke|delete|block|unblock):(\d+)$/.exec(value);
  const cancel=/^cancel:(\d+)$/.exec(value);
  try{
    if(info){
      const c=await context(admin,Number(info[1]));
      await send(token,chat,card(c),{parse_mode:'HTML',reply_markup:buttons(c.report.id,c),reply_to_message_id:msg});
    }else if(change){
      const id=Number(change[2]);
      await status(admin,id,change[1] as 'reviewing'|'resolved'|'dismissed',adminId);
      await send(token,chat,'Report #'+id+' marked '+change[1]+'.',{reply_to_message_id:msg});
    }else if(confirm){
      const id=Number(confirm[2]),c=await context(admin,id);
      if((confirm[1]==='revoke'||confirm[1]==='delete')&&!c.proposal) throw new Error('No proposal is attached.');
      if((confirm[1]==='block'||confirm[1]==='unblock')&&!c.ownerId) throw new Error('No creator account is attached.');
      await tg(token,'editMessageReplyMarkup',{chat_id:chat,message_id:msg,reply_markup:{inline_keyboard:[
        [{text:'⚠️ Confirm '+(confirm[1]==='revoke'?'Revoke URL':confirm[1]==='delete'?'Delete proposal':confirm[1]==='block'?'Block creator':'Unblock creator'),callback_data:'do:'+confirm[1]+':'+id}],
        [{text:'Cancel',callback_data:'cancel:'+id}],
      ]}});
    }else if(cancel){
      const c=await context(admin,Number(cancel[1]));
      await tg(token,'editMessageReplyMarkup',{chat_id:chat,message_id:msg,reply_markup:buttons(c.report.id,c)});
      await send(token,chat,'Action cancelled.',{reply_to_message_id:msg});
    }else if(execute){
      const id=Number(execute[2]),c=await context(admin,id);
      const result=await act(admin,execute[1] as 'revoke'|'delete'|'block'|'unblock',c,adminId);
      const fresh=await context(admin,id);
      await tg(token,'editMessageReplyMarkup',{chat_id:chat,message_id:msg,reply_markup:buttons(id,fresh)}).catch(()=>null);
      await send(token,chat,result,{reply_to_message_id:msg});
    }
  }catch(error){
    const message=String((error as Error)?.message??error).slice(0,280);
    await send(token,chat,'Action failed: '+message,{reply_to_message_id:msg}).catch(()=>null);
  }
  return ok();
});
