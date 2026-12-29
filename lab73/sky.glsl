if(uSky73.z>0.0){
   vec3 dir=normalize(vColor);
   vec3 sun=vec3(uSky73.x,uSky73.y,0.);
   float night=1.-smoothstep(-.32,.08,sun.y);
   vec3 sky=mix(uFog,mix(vec3(.09,.40,.84),vec3(.023,.037,.14),night),smoothstep(.0,.84,dir.y));
   float d=distance(dir,sun);
   sky+=uSky73.z*vec3(1.,.72,.35)*(.44*(1.-smoothstep(.0,.35,d))+1.-smoothstep(.076,.080,d));
   float moon=distance(dir,-sun);
   sky+=vec3(.83,.94,1.)*night*(1.-smoothstep(.056,.060,moon));
   if(night>.05&&dir.y>0.){
    if(uVeil80>0.){
     float t=uVeil80-1.;
     float wave=sin(5.*dir.x+3.*dir.z+3.*t);
     float ridge=.33+.098*wave+.046*sin(12.*dir.z-6.*t);
     float h=dir.y-ridge;
     float curtain=smoothstep(-.046,.01,h)*(1.-smoothstep(.0,.32,h));
     float shimmer=.66+.16*sin(dir.z*85.+wave*6.+t*9.)+.1*sin(dir.x*110.+t*12.);
     sky+=night*curtain*shimmer*mix(vec3(.04,.91,.67),vec3(.69,.28,1.),smoothstep(.0,.2,h));
    }
    vec2 grid=dir.xz/(dir.y+.3)*51.;
    float rnd=fract(sin(dot(floor(grid),vec2(12.37,7.13)))*67.35);
    sky+=night*step(.958,rnd)*(1.-smoothstep(.025,.11,length(fract(grid)-.5)));
   }
   gl_FragColor=vec4(sky,1.);
   return;
  }
