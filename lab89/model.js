// One set of voxel parts for the dressing mirror, remote players and aim tests.
const catalog89=AVATAR_CATALOG;
const pigments89=new Map();
function pigment89(hex){
 if(!pigments89.has(hex))pigments89.set(hex,[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255));
 return pigments89.get(hex);
}
function avatar89(box,look={},gear={}){
 const {body=0,cut=0,hair=1,tone=1,suit=0}=look;
 const [cloth,trim,pants,gem]=(catalog89.suits[suit]||catalog89.suits[0]).colors.map(pigment89);
 const skin=pigment89((catalog89.tones[tone]||catalog89.tones[1])[0]);
 const locks=pigment89((catalog89.hair[hair]||catalog89.hair[1])[0]);
 const shine=locks.map(x=>Math.min(1,x*1.14+.09));
 const dark=pigment89('231f38'),boot=pigment89('543229'),gold=pigment89('ffcd53');
 const team=gear.team==='red'?pigment89('ff2139'):gear.team==='blue'?pigment89('247aff'):null;
 const plate=gear.armor===2?pigment89('40e4e1'):pigment89('a0badd');
 const width=[.47,.43,.53][body]||.47,shoulder=width/2+.088;
 const accent=team||trim;
 const pair=(x,y,z,w,h,d,c)=>{box(-x,y,z,w,h,d,c);box(x,y,z,w,h,d,c)};
 // Boots, cuffs and tunic, with a different cut for each outfit.
 pair(.133,.095,0,.222,.42,.29,pants);
 pair(.133,0,-.045,.24,.155,.395,boot);
 pair(.133,.135,0,.245,.068,.328,gear.armor?plate:trim);
 box(0,.433,0,width,.604,.365,cloth);
 if(body===1)box(0,.355,0,.535,.195,.399,cloth);
 if(body===2)box(0,.85,0,.575,.168,.389,cloth);
 box(0,.435,0,width+.046,.062,.402,trim);
 box(0,.535,0,width+.039,.094,.418,boot);
 box(0,.533,-.223,.116,.097,.04,gold);
 pair(shoulder,.551,0,.158,.302,.227,skin);
 pair(shoulder,.46,-.018,.17,.155,.24,skin);
 pair(shoulder,.597,0,.177,.081,.256,boot);
 pair(shoulder,.734,0,.179,.269,.292,cloth);
 pair(shoulder,.725,0,.188,.087,.313,accent);
 if(suit===0){
  for(let i=0;i<5;i++)box(.155-i*.077,.625+i*.072,-.194,.106,.08,.037,boot);
 }else if(suit===1){
  for(let i=0;i<2;i++)box(0,.68+i*.126,0,width+.012,.06,.381,trim);
 }else if(suit===2){
  pair(.135,.7,-.198,.15,.13,.06,boot);
  pair(.135,.777,-.225,.154,.04,.025,trim);
  box(0,.57,.239,.416,.396,.145,boot);
  box(0,.83,.297,.43,.094,.067,trim);
 }else if(suit===3){
  box(0,.625,-.198,.106,.344,.04,trim);
  pair(.133,.34,0,.235,.133,.328,cloth);
 }else{
  // Layered capes with individual crests, also visible from behind.
  box(0,.277,.234,.54,.73,.081,cloth);
  box(0,.245,.235,.564,.09,.093,trim);
  box(0,.505,.286,.092,.335,.04,gem);
  box(0,.604,.29,.246,.096,.04,trim);
  pair(.163,.628,-.193,.064,.338,.036,trim);
  box(0,.727,-.197,.135,.146,.039,gem);
  if(suit===4)pair(.185,.222,.236,.123,.23,.124,gem);
  if(suit===5)pair(.17,.359,.289,.066,.226,.041,trim);
  if(suit===6)pair(.289,.893,.121,.192,.189,.227,gold);
 }
 if(gear.armor){
  box(0,.65,0,width+.03,.208,.427,plate);
  pair(shoulder,.856,0,.219,.149,.369,plate);
  pair(shoulder,.845,0,.224,.042,.38,trim);
  box(0,.706,-.231,.12,.12,.048,gem);
 }
 box(0,.938,0,width+.045,.113,.455,accent);
 box(.093,.867,-.238,.114,.118,.049,accent);
 if(team)box(0,.81,.298,.492,.122,.06,team);
 // Wide eyes with highlights, a nose and a small smile.
 box(0,1.04,0,.518,.478,.457,skin);
 pair(.263,1.16,0,.065,.132,.102,skin);
 pair(.114,1.211,-.239,.091,.106,.03,dark);
 pair(.125,1.27,-.26,.034,.04,.017,[1,1,1]);
 pair(.114,1.351,-.241,body===1?.101:.132,body===2?.038:.026,.03,locks);
 box(0,1.178,-.246,.061,.057,.055,skin);
 box(0,1.113,-.24,.104,.022,.03,pigment89('993e44'));
 if(body===1)pair(.167,1.29,-.25,.04,.023,.013,dark);
 if(body===2)box(0,1.04,-.222,.278,.047,.045,locks);
 if(cut!==5){
  box(0,1.438,0,.571,.155,.513,locks);
  box(0,1.244,.2,.564,.255,.128,locks);
  pair(.252,1.289,.006,.078,.199,.437,locks);
  if(cut===0){
   box(-.073,1.406,-.232,.373,.132,.095,locks);
   box(-.082,1.57,-.085,.325,.061,.347,shine);
  }else if(cut===1){
   box(0,.808,.247,.577,.6,.167,locks);
   pair(.249,.922,-.206,.106,.53,.144,locks);
   pair(.265,1.256,-.281,.049,.18,.012,shine);
  }else if(cut===2){
   box(0,1.467,.291,.153,.134,.159,gem);
   box(0,1.193,.399,.22,.426,.201,locks);
   box(0,.979,.461,.151,.277,.157,locks);
   box(.126,1.393,-.237,.236,.09,.084,locks);
  }else if(cut===3){
   for(let i=-1;i<2;i++){
    box(i*.191,1.433,-.131,.22,.187+(i===0?.077:0),.31,locks);
    box(i*.179,1.528,.121,.202,.139,.28,shine);
   }
   pair(.292,1.261,.067,.135,.249,.37,locks);
  }else{
   box(0,1.573,0,.17,.143,.499,locks);
   box(0,1.7,-.071,.153,.051,.291,shine);
  }
  if(gear.armor||suit===6)box(0,1.447,-.293,.562,.06,.034,gear.armor?plate:gold);
 }
 if(gear.blade){
  const x=shoulder+.037;
  box(x,.394,-.193,.069,.358,.078,boot);
  box(x,.689,-.193,.349,.075,.111,gold);
  box(x,.76,-.193,.106,.583,.08,gear.blade===2?[.23,.93,.91]:[.8,.85,.96]);
  box(x,1.343,-.193,.064,.122,.063,[.9,1,1]);
 }
}
function drawPlayer89(v,p,profile){
 const start=v.length,base=p.y-1.62,angle=p.yaw||0;
 avatar89((x,y,z,w,h,d,c)=>drawCube(v,x,y,z,w,h,d,c),profile?.look,profile||p);
 const s=Math.sin(angle),c=Math.cos(angle);
 for(let i=start;i<v.length;i+=6){
  const x=v[i],z=v[i+2];
  v[i]=p.x+c*x-s*z;v[i+1]+=base;v[i+2]=p.z+s*x+c*z;
 }
}
