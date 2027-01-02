/* סדר המסכים: לשלוח ולהעביר הלאה, בלי לחפש */
{
  /* אצל החבר: מיד אחרי הניחוש, מעל הסרטון, הכפתור שמעביר את המשחק הלאה */
  $('p2').before($('back'));
  /* מסך השליחה: שומעים, שולחים. כל השאר מחכה מאחורי כפתור אחד */
  { const box3 = $('send'), more = document.createElement('details'), sum = document.createElement('summary'), pairs = [...box3.querySelectorAll('.pair')], note3 = $('shareMsg').previousElementSibling; more.id = 'od'; sum.textContent = 'עוד אפשרויות'; more.append(sum, $('name').closest('label'), $('cutOpen').parentElement, $('cut'), box3.querySelector('h3.up'), ...pairs.slice(1), $('voxMsg'), $('advice'), $('tips'), $('drop'));
    $('coach').after($('share'), $('shareMsg'), $('film'), pairs[0], more, note3); }
}
