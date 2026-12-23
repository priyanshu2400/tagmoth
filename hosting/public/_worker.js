// Keep the incoming Pages URL intact for the viewer's origin checks and CSP.
// All routing, storage and static assets belong to the existing Workers.
export default {
  fetch(request, env) {
    return env.ORIGIN.fetch(request)
  },
}
