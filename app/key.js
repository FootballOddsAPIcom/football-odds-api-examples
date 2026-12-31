// Your key: it is chosen on the page and kept in your browser, so that none is in the code

const API = 'https://footballoddsapi.com/v1';
const key = localStorage.oddsKey || 'demo';
const paid = key !== 'demo';
const headers = { 'X-Api-Key': key };

$('plan').value = paid ? 'paid' : 'demo';
$('key').value = paid ? key : '';
$('key').hidden = !paid;
$('get').hidden = paid;
$('plan').onchange = () => {
  if ($('plan').value === 'demo') return $('keys').onsubmit();
  $('key').hidden = false;
  $('key').focus();
};
$('keys').onsubmit = event => {
  event?.preventDefault();
  localStorage.oddsKey = $('plan').value === 'paid' && $('key').value.trim() || 'demo';
  location.reload();   // the page starts again with it
};
