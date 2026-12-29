'use strict';
function nickname(raw){
 const s=typeof raw==='string'?raw.normalize('NFKC').trim().slice(0,16):'';
 if(!/^[a-zA-ZĄąĆćĘęŁłŃńÓóŚśŹźŻż0-9 _-]+$/.test(s)||s.replace(/\D/g,'').length>=6)return 'Odkrywca';
 const flat=s.toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[^a-z0-9]/g,'')
  .replace(/[013457]/g,c=>({'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t'})[c]).replace(/(.)\1+/g,'$1');
 if(!/[a-z]/i.test(s.replace(/[ĄąĆćĘęŁłŃńÓóŚśŹźŻż]/g,'x'))||
   /kurw|chuj|huj|jeb[a-z]|pierd[oae]|cip[aoy]|pizd|dziwk|skurw|pedal|debil|idiot|fuck|shit|bitch|nigg?er|nazi|hitler|porn|seks|sex|admin|moderator|discord|whatsap|snapchat|telegram/.test(flat))return 'Odkrywca';
 return s;
}
module.exports=nickname;
