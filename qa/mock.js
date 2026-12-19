export function createClient(){
 const user={id:'qa',email:'test@example.invalid',user_metadata:{display_name:'Test Student'}};
 const session={user,access_token:'local-fixture'};
 const query={select:()=>query,eq:()=>query,maybeSingle:async()=>({data:null}),upsert:async()=>({})};
 return {from:()=>query,rpc:async()=>({data:[]}),auth:{
  getSession:async()=>({data:{session:new URLSearchParams(location.search).has('student')?session:null}}),
  onAuthStateChange:()=>{},
  signInWithOtp:async()=>({}),
  verifyOtp:async({token})=>token==='123456'?{data:{session}}:{error:{code:'otp_expired'}},
  signInWithPassword:async({password})=>password==='fixture-only'?{data:{session}}:{error:{message:'Invalid credentials'}},
  updateUser:async({data})=>{Object.assign(user.user_metadata,data);return {data:{user}};}
 }};
}
