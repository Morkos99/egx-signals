(function(){
  var css=document.createElement('style');
  css.textContent='#stamp{position:fixed;inset-inline-start:10px;bottom:10px;z-index:40;background:rgba(17,27,38,.94);border:1px solid #1f2c3b;color:#b9cbe0;font:12px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;padding:6px 11px;border-radius:999px;direction:rtl;box-shadow:0 6px 18px rgba(0,0,0,.35);max-width:calc(100% - 20px);text-align:center}';
  document.head.appendChild(css);
  var el=document.createElement('div');
  el.id='stamp'; el.textContent='بيحمّل…';
  addEventListener('DOMContentLoaded',function(){document.body.appendChild(el);});
  fetch('data.json?v='+Date.now(),{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){
    var dt=d.u||d.last_update||'—';
    el.innerHTML='آخر تحديث أسعار: <b>'+dt+'</b> · المصدر: Arab Finance + بورصة مصر (تحقق)';
    el.title='أسعار الإغلاق اليومية من Arab Finance، متحقق منها مع التغذية الرسمية لبورصة مصر';
  }).catch(function(){el.textContent='تعذر جلب تاريخ آخر تحديث';});
})();
