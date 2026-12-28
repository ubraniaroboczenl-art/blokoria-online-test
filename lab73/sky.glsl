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
    vec2 grid=dir.xz/(dir.y+.3)*51.;
    float rnd=fract(sin(dot(floor(grid),vec2(12.37,7.13)))*67.35);
    sky+=night*step(.958,rnd)*(1.-smoothstep(.025,.11,length(fract(grid)-.5)));
   }
   gl_FragColor=vec4(sky,1.);
   return;
  }
