/* DECK ↔ IKEA · Interface stable de commande. Simulation sans hub.
   Le futur service hébergé sur l'iMac exposera, sur la même origine :
     GET  /api/deck/state         -> { devices: { "lampe-01": {on,brightness}, ... } }
     POST /api/deck/command       -> { id, on?, brightness? }
   Aucun jeton IKEA/HA n'est stocké dans la page GitHub Pages.
*/
(function(root){
  "use strict";
  const DEVICES=Object.freeze([
    {id:"lampe-01",name:"Bandeau cuisine",type:"light"},
    {id:"lampe-02",name:"Tête de lit",type:"light"},
    {id:"lampe-03",name:"Applique HAY",type:"light"},
    {id:"lampe-04",name:"Autre applique",type:"light"},
    {id:"lampe-05",name:"Lampe fenêtre",type:"light"},
    {id:"lampe-06",name:"Suspension repas",type:"light"},
    {id:"lampe-07",name:"Lampadaire",type:"light"},
    {id:"lampe-08",name:"Philips Hue Iris",type:"light"},
    {id:"lampe-09",name:"Lampe étoile (réservée)",type:"light"},
    {id:"audio-power",name:"Alimentation amplificateur",type:"switch"}
  ]);
  const KEY="deck-ikea-simulation-v1";
  const known=new Set(DEVICES.map(item=>item.id));
  const clamp=value=>Math.max(1,Math.min(100,Math.round(Number(value)||1)));
  function initial(){
    return Object.fromEntries(DEVICES.map(item=>[item.id,{on:false,...(item.type==="light"?{brightness:80}:{})}]));
  }
  function validState(data){
    const baseline=initial();
    if(data&&typeof data==="object"){
      for(const device of DEVICES){
        const value=data[device.id];
        if(value&&typeof value==="object"){
          baseline[device.id].on=value.on===true;
          if(device.type==="light"&&Number.isFinite(Number(value.brightness))) baseline[device.id].brightness=clamp(value.brightness);
        }
      }
    }
    return baseline;
  }
  function simulator(){
    let current;
    try{current=validState(JSON.parse(localStorage.getItem(KEY)||"null"))}catch(_){current=initial()}
    return Object.freeze({
      mode:"simulation",
      async state(){return structuredCopy(current)},
      async command({id,on,brightness}){
        if(!known.has(id))throw Error("Équipement inconnu : "+id);
        if(on!==undefined&&typeof on!=="boolean")throw Error("État ON/OFF incorrect");
        const item=DEVICES.find(x=>x.id===id);
        if(brightness!==undefined&&item.type!=="light")throw Error("Pas de variateur sur une prise");
        if(on!==undefined)current[id].on=on;
        if(brightness!==undefined){current[id].brightness=clamp(brightness);if(on===undefined)current[id].on=true}
        try{localStorage.setItem(KEY,JSON.stringify(current))}catch(_){}
        return structuredCopy(current);
      }
    });
  }
  function structuredCopy(value){return JSON.parse(JSON.stringify(value))}
  function macBridge(){
    // Ce mode sera utilisable seulement lorsque DECK et la passerelle locale
    // seront servis par le même iMac/origine HTTP(S). Pas de contrôle direct depuis GitHub Pages.
    async function request(url,options){
      const res=await fetch(url,{credentials:"same-origin",...options});
      if(!res.ok)throw Error("Passerelle indisponible (HTTP "+res.status+")");
      return res.json();
    }
    return Object.freeze({
      mode:"imac",
      async state(){const payload=await request("/api/deck/state");return validState(payload.devices)},
      async command(command){
        if(!known.has(command.id))throw Error("Équipement inconnu");
        const payload=await request("/api/deck/command",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify(command)
        });
        return validState(payload.devices);
      }
    });
  }
  root.DeckIkea=Object.freeze({devices:DEVICES,simulator,macBridge,version:1});
})(window);
