(() => {
  "use strict";
  // Never interpret callback success/code/name/phone. Only the authenticated API finalizes.
  history.replaceState(null,"",location.pathname);
  let target;
  try { target=sessionStorage.getItem("mozaic.identity.target");sessionStorage.removeItem("mozaic.identity.target"); } catch {}
  if (target==="native") {
    // Deep-link interception closes Expo's auth browser; a visible link remains as fallback.
    location.replace("mozaic://identity/return");
  } else if (target==="web") {
    location.replace("/?identity_return=1");
  }
})();
