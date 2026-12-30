/* main.js: start-up. */
(function () {
  'use strict';
  EFB.appearance.init();
  EFB.osk.init();
  EFB.notes.init();
  EFB.shell.init();
  if (!EFB.storageOk()) EFB.toast('This browser is blocking storage, so changes will be lost when you close the page.');
})();
