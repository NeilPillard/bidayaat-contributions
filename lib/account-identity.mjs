import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from '../public/supabase-config.js';

export class AccountError extends Error{constructor(message,status=400){super(message);this.status=status;}}
export async function verifiedAccount(request,fetcher=fetch){
 const authorization=request.headers.get('authorization');
 if(!authorization?.startsWith('Bearer '))throw new AccountError('Sign in to edit your profile.',401);
 const response=await fetcher(SUPABASE_URL+'/auth/v1/user',{headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:authorization},cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new AccountError('Your session has expired. Sign in again.',401);
 const user=await response.json();
 if(!user.id||user.is_anonymous||!user.email_confirmed_at)throw new AccountError('Verify your email before editing your profile.',401);
 return{id:user.id,email:user.email||'',name:user.user_metadata?.display_name||user.user_metadata?.full_name||'Learner'};
}
