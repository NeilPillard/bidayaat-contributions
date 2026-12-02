export default {
  fetch(request, env) {
    return env.BIDAYAAT_WORKER.fetch(request);
  },
};
