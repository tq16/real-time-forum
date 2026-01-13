export async function apiFetch(navigate, url, options = {}) {
  // ✅ always send cookies (session_token) for same-origin requests
  options.credentials = options.credentials ?? "include";
  
  
  try {
    const res = await fetch(url, options);

    let data = null;
    try { data = await res.json(); } catch {}

    if (!res.ok) {
      const msg = data?.message || `Request failed (${res.status})`;

      if (res.status === 401) {
        navigate("error", { code: 401, title: "401 - Not logged in", message: msg });
        return null;
      }
      if (res.status === 405) {
        navigate("error", { code: 405, title: "405 - Method not allowed", message: msg });
        return null;
      }
      if (res.status === 404) {
        navigate("error", { code: 404, title: "404 - Not found", message: msg });
        return null;
      }
      if (res.status >= 500) {
        navigate("error", { code: 500, title: "500 - Server error", message: msg });
        return null;
      }

      navigate("error", { code: res.status, title: `Error ${res.status}`, message: msg });
      return null;
    }

    return data;
  } catch {
    navigate("error", {
      code: 0,
      title: "Network error",
      message: "Could not reach the server. Is Go running?",
    });
    return null;
  }
}
