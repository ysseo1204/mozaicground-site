/* No analytics, personal data, Supabase sessions, provider bodies or token persistence. */
(() => {
  "use strict";
  let ticket=new URLSearchParams(location.hash.slice(1)).get("ticket")||"";
  const target=new URLSearchParams(location.hash.slice(1)).get("target");
  history.replaceState(null,"",location.pathname);
  try { sessionStorage.setItem("mozaic.identity.target",target==="web"?"web":"native"); } catch {}
  const status=document.getElementById("status");
  const button=document.getElementById("start");
  const config=window.MOZAIC_IDENTITY_CONFIG;
  let validConfig=false;
  try {
    const url=new URL(config?.functionsUrl);
    validConfig=config.enabled===true && url.protocol==="https:" && /^[a-z0-9-]+\.supabase\.co$/.test(url.hostname)
      && url.pathname==="/functions/v1" && !url.search && !url.hash && !url.username && !url.password
      && typeof config.anonKey==="string" && config.anonKey.length>=20;
  } catch {}
  if (!validConfig || !/^[A-Za-z0-9_-]{43}$/.test(ticket)) {
    status.textContent="본인인증을 시작할 수 없어요. Mozaic으로 돌아가 다시 시도해주세요.";
    ticket="";
    return;
  }
  let launch;
  status.textContent="인증창을 준비하고 있어요.";
  const prepare=async()=>{
    try {
      await new Promise((resolve,reject)=>{
        if (window.PortOne?.requestIdentityVerification) return resolve();
        const script=document.createElement("script");
        const timer=setTimeout(()=>reject(new Error("sdk_timeout")),8000);
        script.src="https://cdn.portone.io/v2/browser-sdk.js";
        script.onload=()=>{clearTimeout(timer);resolve();};
        script.onerror=()=>{clearTimeout(timer);reject(new Error("sdk_unavailable"));};
        document.head.appendChild(script);
      });
      const response=await fetch(`${config.functionsUrl}/launch-identity-verification`,{
        method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",redirect:"error",
        headers:{"Content-Type":"application/json",apikey:config.anonKey},body:JSON.stringify({ticket}),signal:AbortSignal.timeout(10000)
      });
      ticket="";
      if (!response.ok) throw new Error("launch_unavailable");
      const payload=await response.json();
      const expiry=Date.parse(payload.expiresAt);
      if (payload.contractVersion!==2 || !Number.isFinite(expiry) || expiry<=Date.now() || expiry>Date.now()+605000
        || payload.redirectUrl!=="https://mozaicground.com/identity/return/"
        || typeof payload.storeId!=="string" || typeof payload.channelKey!=="string"
        || !/^mzi[0-9a-f]{32}$/.test(payload.identityVerificationId)) throw new Error("invalid_launch");
      launch=payload;
      status.textContent="아래 버튼으로 인증창을 열어주세요.";
      button.disabled=false;
    } catch {
      ticket="";
      status.textContent="인증창을 열지 못했어요. Mozaic으로 돌아가 상태를 확인해주세요. 새 요청은 만료 후 다시 시작할 수 있습니다.";
    }
  };
  button.addEventListener("click",async()=>{
    if(button.disabled || !launch) return;
    button.disabled=true;
    if (Date.parse(launch.expiresAt)<=Date.now()) {
      launch=null;
      status.textContent="인증 요청이 만료됐어요. Mozaic으로 돌아가 다시 시작해주세요.";
      return;
    }
    status.textContent="인증창에서 본인확인을 진행해주세요.";
    const payload=launch;
    launch=null;
    try {
      // Use the provider's supported window type. All preparation is finished
      // before this user gesture, so a PC popup is not blocked by async fetch.
      await window.PortOne.requestIdentityVerification({storeId:payload.storeId,channelKey:payload.channelKey,
        identityVerificationId:payload.identityVerificationId,redirectUrl:payload.redirectUrl,forceRedirect:true});
      location.replace("/identity/return/");
    } catch {
      status.textContent="인증을 마치지 못했어요. Mozaic으로 돌아가 상태를 확인해주세요.";
    }
  });
  prepare();
})();
