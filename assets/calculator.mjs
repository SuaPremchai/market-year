const $ = id => document.getElementById(id);

// Use the displayed daily observation, never a historical monthly average.
export const rate = id => Number($('snapshot-'+id).nextElementSibling.querySelector('.quote').textContent.replaceAll(',',''));
// Both locales display a decimal point and comma-grouped thousands.
export function readAmount(text) {
  const value = text.trim();
  if (!/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:[.][0-9]{1,4})?$/.test(value)) return null;
  const amount = Number(value.replaceAll(',',''));
  return amount > 0 && amount < 10000000 ? amount : null;
}

export function setupCalculator(t, grades, money) {
  const dialog = $('calc'), amount = $('amount'), picker = $('calc-grade'), result = $('result');
  let mode = 'litres';
  const amounts = {litres:'40', budget:'1000', gold:'1'};
  const presets = {litres:[10,20,40,50], budget:[300,500,1000,1500], gold:[0.25,0.5,1,2]};
  const currency = () => t('บาท','THB');

  function calculate() {
    const text = amount.value;
    amounts[mode] = text;
    const n = readAmount(text);
    for (const preset of $('presets').children) {
      preset.setAttribute('aria-pressed', Number(preset.value) === n);
    }
    amount.setAttribute('aria-invalid', text !== '' && n === null);
    if (n === null) {
      result.textContent = t('กรอกค่ามากกว่า 0 และน้อยกว่า 10 ล้าน ใช้จุดทศนิยมได้ถึง 4 ตำแหน่ง','Enter a positive amount below 10 million, with up to four decimal places.');
      return;
    }
    const ids = mode === 'gold' ? ['buy','sell'] : [picker.value];
    if (!ids.every(id => Number.isFinite(rate(id)) && rate(id)>0)) {
      result.textContent = t('ไม่มีราคาในรอบนี้','No price for this snapshot');
      return;
    }
    function row(label, total, unit = currency()) {
      return `<span>${label}</span><b>${money(total)} ${unit}</b>`;
    }
    if (mode === 'gold') {
      result.innerHTML = row($('snapshot-buy').textContent, n * rate('buy')) +
        row($('snapshot-sell').textContent, n * rate('sell'));
    } else {
      const price = rate(picker.value);
      result.innerHTML = mode === 'budget'
        ? row(t('เติมได้ประมาณ','Estimated volume'), n/price, t('ลิตร','L'))
        : row(t('ยอดประมาณ','Estimated cost'), n*price);
    }
  }

  function render() {
    const gold = mode === 'gold', budget = mode === 'budget';
    $('calc-date').textContent = $(gold ? 'snapshot-gold-date' : 'snapshot-fuel-date').textContent;
    $('calc-fuel').textContent = t('น้ำมัน','Fuel');
    $('calc-gold').textContent = t('ทองคำแท่ง','Gold bar');
    $('calc-gold').setAttribute('aria-pressed',gold);
    $('calc-fuel').setAttribute('aria-pressed',!gold);
    $('fuel-picker').hidden = $('reverse').hidden = gold;
    $('calc-grade-label').textContent = t('ชนิดน้ำมัน','Fuel grade');
    for (const option of picker.options) {
      option.text = t(...grades[option.value])+' · '+money(rate(option.value))+' '+t('บาท/ลิตร','THB/L');
    }
    $('amount-label').textContent = gold ? t('น้ำหนัก (บาททองคำ)','Weight (baht-weight)') :
      budget ? t('งบประมาณ (บาท)','Budget (THB)') : t('ปริมาณ (ลิตร)','Volume (L)');
    $('reverse').textContent = budget ? t('ระบุลิตรแทน','Enter litres') : t('ระบุงบแทน','Enter budget');
    $('calc-note').textContent = gold
      ? t('อิงราคาทองคำแท่ง 96.5% รอบนี้ ไม่รวมค่าธรรมเนียม','Based on the 96.5% gold bar snapshot, excluding fees.')
      : $('snapshot-fuel').textContent + ' · ' + $('snapshot-fuel-unit').textContent;
    $('presets').innerHTML = presets[mode].map(n => {
      const label = gold ? t(n < 1 ? (n*4)+' สลึง' : n+' บาท',String(n)) : n.toLocaleString('en-US');
      return `<button type="button" value="${n}">${label}</button>`;
    }).join('');
    amount.value = amounts[mode];
    calculate();
  }
  for (const id of Object.keys(grades)) picker.add(new Option('',id));
  $('open-calculator').onclick = () => { render(); dialog.showModal(); };
  $('close-calc').onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  };
  $('calc-fuel').onclick = () => { if (mode === 'gold') mode = 'litres'; render(); };
  $('calc-gold').onclick = () => { mode = 'gold'; render(); };
  $('reverse').onclick = () => { mode = mode === 'litres' ? 'budget' : 'litres'; render(); };
  $('presets').onclick = e => {
    if (e.target.tagName !== 'BUTTON') return;
    amount.value = e.target.value;
    calculate();
  };
  amount.oninput = picker.onchange = calculate;
  return () => { if(dialog.open) render(); };
}
