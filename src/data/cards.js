// Every card lives in cards/<id>/. cards/list.json names the folders to load.
(()=>{
const json=url=>fetch(url,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(url);return r.json()});
FFA.cards={
  async load(){
    try{
      const ids=await json('cards/list.json');
      const cards=await Promise.all(ids.map(id=>json(`cards/${id}/${id}.json`)
        .then(c=>({id,name:c.name,...c.card,art:`cards/${id}/icon-${id}.png`}))
        .catch(e=>{console.warn('Card folder skipped:',id,e);return null})));
      const good=cards.filter(c=>{
        if(!c)return false;
        const errors=FFA.io.validate({...DEFAULT_DATA,cards:[c,...DEFAULT_DATA.cards.filter(x=>x.id!==c.id).slice(0,2)]});
        if(errors.length)console.warn('Card folder skipped:',c.id,errors);
        return!errors.length;
      });
      if(good.length>=6)DEFAULT_DATA.cards=good;
    }catch(e){console.warn('Using built-in cards (folders need a web server):',e)}
  }
};
})();
