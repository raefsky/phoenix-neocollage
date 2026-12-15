// La scheda delle informazioni: versione, come si usa, i tasti, le tue foto, la licenza, i modelli, i caratteri.
const schedaInfo = document.getElementById('scheda-info');
// si apre dall'inizio: il fuoco va sul titolo, non sul tasto «Chiudi» in fondo
document.getElementById('cmd-info').addEventListener('click', () => {
  schedaInfo.showModal();
  schedaInfo.scrollTop = 0;
  document.getElementById('titolo-info').focus();
});
