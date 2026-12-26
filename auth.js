"use strict";
window.Auth = (() => {
  let client=null, initializing=null, recovery=false, confirming=false;
  const configured=()=>!!(CONFIG.supabaseUrl&&CONFIG.supabaseAnonKey);
  function loadSdk(){return new Promise((resolve,reject)=>{if(window.supabase)return resolve();const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.94.1";s.onload=resolve;s.onerror=()=>reject(Error("Could not load authentication. Check your internet connection."));document.head.append(s)})}
  async function init(){if(!configured())return null;if(initializing)return initializing;initializing=(async()=>{await loadSdk();client=supabase.createClient(CONFIG.supabaseUrl,CONFIG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});client.auth.onAuthStateChange((event,session)=>{if(event==="PASSWORD_RECOVERY"){recovery=true;setTimeout(()=>App.recovery(),0)}if(event==="SIGNED_OUT"&&!Data.isDemo&&!confirming){Data.clear();setTimeout(()=>App.go("login"),0)}});return client})();return initializing}
  const result=async p=>{const {data,error}=await p;if(error)throw Error(error.message);return data};
  function requireClient(){if(!client)throw Error("Cloud authentication is not configured yet. Use the demo, or configure Supabase in config.js.");return client}
  const callbackUrl=(confirmation=false)=>{
    const url=new URL(location.origin+location.pathname);
    if(confirmation)url.searchParams.set("auth","confirm");
    return url.href;
  };
  // Capture the incoming URL before the SDK removes the auth fragment.
  async function finishConfirmation(accessToken){
    if(!configured()||!accessToken)throw Error("Confirmation link is invalid or expired.");
    confirming=true;
    try{
      await init();
      const {session}=await result(client.auth.getSession());
      if(!session||session.access_token!==accessToken)throw Error("Confirmation link is invalid or expired.");
      const {user}=await result(client.auth.getUser());
      if(!user||!user.email_confirmed_at)throw Error("Email verification could not be confirmed.");
      await result(client.auth.signOut({scope:"local"}));
      Data.clear();
    }finally{confirming=false}
  }
  async function getProfile(){const c=requireClient();let {user}=await result(c.auth.getUser());if(!user)return null;const profile=await result(c.from("profiles").select("id,name,email,role,status,created_at").eq("id",user.id).single());if(profile.status!=="active"){await c.auth.signOut();throw Error("Your account is blocked. Contact the administrator.")}return profile}
  async function enter(){const profile=await getProfile();if(!profile)return null;await result(client.rpc("record_login"));await Data.activateCloud(client,profile);return profile}
  async function restore(){if(!configured())return null;await init();if(recovery)return null;const {session}=await result(client.auth.getSession());if(!session)return null;return enter()}
  async function signup({name,email,password}){const c=requireClient();if(password.length<8)throw Error("Password must be at least 8 characters.");const {session}=await result(c.auth.signUp({email,password,options:{data:{name:name.trim()},emailRedirectTo:callbackUrl(true)}}));if(session)return enter();return null}
  async function login({email,password}){const c=requireClient();const {error}=await c.auth.signInWithPassword({email,password});if(error){if(error.status===429)throw Error("Too many attempts. Please wait and try again.");throw Error("Email ya password sahi nahi hai. Verify your email first.")}return enter()}
  async function forgot(email){await result(requireClient().auth.resetPasswordForEmail(email,{redirectTo:callbackUrl()}))}
  async function reset(password){if(password.length<8)throw Error("Password must be at least 8 characters.");await result(requireClient().auth.updateUser({password}));recovery=false;return enter()}
  async function signout(){if(!Data.isDemo&&client)await result(client.auth.signOut());Data.clear()}
  async function deleteAccount(){if(Data.isDemo)throw Error("Demo accounts are not real.");await result(requireClient().rpc("delete_my_account"));await client.auth.signOut({scope:"local"});Data.clear()}
  return {init,restore,finishConfirmation,signup,login,forgot,reset,signout,deleteAccount,configured,get recovery(){return recovery}};
})();
