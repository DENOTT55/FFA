FFA.io={
  KEY:'ffa-data',
  load(){try{const d=JSON.parse(localStorage.getItem(this.KEY));if(d&&!this.validate(d).length)return d}catch(e){}return structuredClone(DEFAULT_DATA)},
  validate(d){
    const e=[],ids=t=>new Set(d[t].map(x=>x.id));
    for(const t of['categories','statuses','cards','skills'])if(!d[t]?.length||ids(t).size!==d[t].length||d[t].some(x=>!x.id))e.push(`${t}: rows need unique ids`);
    if(e.length)return e;
    const fx=(s,where)=>String(s||'').split(';').filter(Boolean).forEach(x=>{const[t,v]=x.split(':');
      if(!FFA.effects[t])e.push(`${where}: unknown effect "${t}"`);
      else if(['status','buff'].includes(t)&&!ids('statuses').has(v))e.push(`${where}: unknown status "${v}"`);
      else if(['damage','all','king','draw'].includes(t)&&!(+v>0))e.push(`${where}: "${t}" needs a positive number`)});
    d.cards.forEach(c=>{if(!ids('categories').has(c.category))e.push(`${c.id}: unknown category`);['A','S','f'].forEach(k=>fx(c[k+'_effects'],c.id))});
    d.skills.forEach(k=>{fx(k.effects,k.id);if(!(+k.cooldown>=0))e.push(`${k.id}: bad cooldown`)});
    d.statuses.forEach(s=>{const h=String(s.onDamageCalc||'').split(':')[0];if(h&&!FFA.hooks.onDamageCalc[h])e.push(`${s.id}: unknown damage hook`)});
    if(d.cards.length<3)e.push('cards: need at least 3');
    return e;
  },
  template(data,type){
    const wb=XLSX.utils.book_new();
    for(const t of type==='csv'?['cards']:Object.keys(data))XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(data[t]),t);
    XLSX.writeFile(wb,type==='csv'?'cards.csv':'game_data.xlsx',{bookType:type});
  },
  async import(file,current){
    let d=structuredClone(current);
    if(/\.json$/i.test(file.name))Object.assign(d,JSON.parse(await file.text()));
    else{
      const csv=/\.csv$/i.test(file.name),wb=csv?XLSX.read(await file.text(),{type:'string'}):XLSX.read(await file.arrayBuffer());
      for(const n of wb.SheetNames){
        const rows=XLSX.utils.sheet_to_json(wb.Sheets[n],{defval:''}),r=rows[0]||{};
        const t=d[n]?n:'category'in r?'cards':'cleansable'in r?'statuses':'cooldown'in r?'skills':'slots'in r?'categories':null;
        if(t)d[t]=rows;
      }
    }
    const errors=this.validate(d);if(errors.length)throw Error(errors.slice(0,6).join('\n'));
    try{localStorage.setItem(this.KEY,JSON.stringify(d))}catch(e){}
    return d;
  }
};
