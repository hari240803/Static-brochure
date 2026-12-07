/*
 * Where the contact form posts. Locally the Worker runs under `wrangler dev` on port 8787;
 * in production it is the deployed Worker. Replace WORKER_URL after the first deploy (see README).
 */
(function () {
  var WORKER_URL = 'https://brightpath-contact.brightpath-static-brochure.workers.dev';
  var local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  window.BRIGHTPATH_CONFIG = {
    contactEndpoint: (local ? 'http://127.0.0.1:8787' : WORKER_URL) + '/contact'
  };
})();
