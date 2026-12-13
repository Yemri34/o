/* Metro Vice — shared island geography, streets and transit. Map authoring coordinates
   use the illustrated atlas. The simulation uses metres with north along positive z. */
(() => {
  'use strict';
  const SCALE = .8;
  const toWorld = (u,v) => ({x:(u-640)*SCALE,z:(472-v)*SCALE});
  const toMap = (x,z) => ({u:x/SCALE+640,v:472-z/SCALE});
  const pairs = text => text.trim().split(/\s+/).map(pair=>pair.split(',').map(Number));
  const points = text => pairs(text).map(([u,v])=>toWorld(u,v));
  function polygon(id,coords) { return {id,points:points(coords)}; }

  const land = [
    polygon('mainland',`
      456,37 474,27 492,30 511,18 538,16 556,20 576,11 596,14 623,12 641,18 674,13 696,19 716,13 739,17 758,11 785,18 806,11 829,16 855,8 878,14 903,11 922,16 943,11 963,20 979,16 1000,22 1026,13 1045,23 1067,16 1094,24 1115,17 1132,24 1150,19 1171,28 1194,24 1214,37 1237,39 1255,56 1268,81 1262,103 1271,126 1259,147 1238,154 1210,149 1188,155 1164,152 1148,167 1144,186 1154,206 1171,226 1191,249 1200,274 1219,292 1228,318 1242,340 1250,364 1265,387 1262,412 1253,431 1237,446 1229,467 1219,481 1215,507 1227,525 1235,549 1224,569 1228,589 1213,605 1218,627 1230,651 1238,676 1252,695 1254,720 1245,741 1228,753 1198,759 1179,749 1156,753 1133,742 1107,747 1084,735 1061,744 1046,761 1024,768 1001,780 982,779 960,791 932,796 905,791 876,797 855,785 828,786 811,772 790,766 772,753 753,746 731,734 717,718 718,697 729,682 735,662 749,651 764,634 788,628 805,617 834,614 854,602 883,602 894,587 917,582 951,584 979,573 1008,578 1022,567 1024,551 1015,530 1009,507 1014,481 1023,459 1020,439 999,434 979,438 956,431 935,433 917,422 894,426 876,413 857,403 852,384 858,362 849,344 857,323 855,301 867,280 862,258 868,237 857,215 861,194 855,176 861,158 849,153 843,168 846,187 837,202 842,222 833,242 840,263 828,281 833,302 827,323 833,347 823,365 828,382 815,399 794,408 770,406 749,415 725,409 701,417 674,408 652,416 629,413 607,421 578,414 559,421 535,416 512,421 489,410 466,409 449,395 437,378 423,367 424,348 413,331 416,310 406,293 413,271 406,252 412,232 409,212 423,192 421,173 431,154 429,136 444,125 458,109 483,105 493,92 485,81 467,75 469,62 455,55`),
    polygon('westwood',`
      13,158 23,140 46,128 57,114 80,110 93,97 113,100 132,91 154,98 177,94 197,101 219,96 239,101 265,98 289,105 311,97 336,106 360,100 380,108 403,103 424,111 438,123 426,135 414,148 413,167 399,181 396,204 388,223 390,245 381,265 385,281 368,288 350,280 326,279 305,268 281,270 258,264 230,273 207,269 186,277 160,271 138,275 116,266 94,269 76,258 56,260 40,247 21,241 14,224 18,203 11,186`),
    polygon('docklands',`
      13,337 26,324 28,307 47,300 62,286 82,292 97,279 122,283 145,276 165,287 187,280 208,289 231,283 250,289 269,287 290,300 315,298 335,308 351,321 362,337 356,356 366,371 357,389 345,401 324,402 305,414 295,432 282,441 289,460 282,475 295,496 294,518 306,536 301,551 284,561 272,579 250,584 240,599 218,600 199,590 173,597 148,591 124,598 98,588 78,590 58,578 30,579 19,564 19,540 10,528 16,508 10,484 18,463 12,444 15,424 10,405 17,387 12,368`),
    polygon('central-park-island',`
      380,482 391,463 409,449 427,445 449,434 467,435 490,430 515,440 538,433 564,441 588,432 608,437 635,431 661,437 688,431 715,437 737,432 761,440 780,438 799,447 813,464 830,473 838,493 852,510 848,531 837,542 839,553 822,566 807,569 787,578 764,576 745,590 721,596 700,611 678,615 650,613 632,621 610,614 584,620 558,612 532,614 513,599 493,595 471,586 448,589 430,577 407,572 402,554 389,537 392,518 384,503`),
    polygon('airport',`
      25,687 34,668 58,660 75,645 96,644 117,634 141,635 164,629 190,634 210,627 231,633 253,625 278,636 298,629 320,636 346,631 363,639 387,635 408,641 431,636 449,649 473,646 486,658 508,663 520,678 545,684 561,698 560,715 549,729 540,747 526,760 503,766 489,781 468,785 450,797 429,805 405,807 385,821 363,824 342,840 318,840 298,856 276,857 260,870 239,879 217,880 204,866 193,846 179,828 175,807 162,791 158,774 138,766 111,771 89,764 62,767 43,759 30,747 24,731 29,713`),
    polygon('blackrock-prison',`
      496,854 508,842 515,823 528,816 534,799 552,795 566,782 585,785 600,774 621,779 639,770 658,777 676,773 690,784 710,786 720,800 738,806 744,823 756,832 759,850 769,866 758,880 759,897 741,904 730,914 707,911 692,924 677,919 658,930 639,922 619,930 604,922 583,927 569,917 548,918 538,902 520,900 513,884 501,877`)
  ];
  const water = [polygon('central-park-lake',`548,549 557,538 575,535 588,539 601,531 621,533 642,526 659,531 679,528 692,535 710,532 721,541 727,554 715,565 700,566 688,579 668,580 652,586 632,581 616,587 598,580 579,583 568,572 554,565`)];
  for (const shape of [...land,...water]) {
    const xx=shape.points.map(p=>p.x), zz=shape.points.map(p=>p.z);
    shape.bounds={minX:Math.min(...xx),maxX:Math.max(...xx),minZ:Math.min(...zz),maxZ:Math.max(...zz)};
  }
  function contains(shape,x,z) {
    const b=shape.bounds;
    if(x<b.minX||x>b.maxX||z<b.minZ||z>b.maxZ)return false;
    let inside=false;
    for(let i=0,j=shape.points.length-1;i<shape.points.length;j=i++){
      const a=shape.points[i],c=shape.points[j];
      if((a.z>z)!==(c.z>z)&&x<(c.x-a.x)*(z-a.z)/(c.z-a.z)+a.x)inside=!inside;
    }
    return inside;
  }
  const isLand=(x,z)=>land.some(s=>contains(s,x,z))&&!water.some(s=>contains(s,x,z));
  const named = (id,name,u,v,more={})=>({id,name,...toWorld(u,v),...more});
  const districts=[
    named('westwood','Westwood',226,159),named('north-hills','North Hills',734,66),
    named('old-town','Old Town',966,153),named('downtown','Downtown',649,244),
    named('little-italy','Little Italy',997,275),named('industrial-district','Industrial District',123,362),
    named('south-docks','South Docks',151,499),named('central-park-island','Central Park Island',662,480),
    named('vice-beach','Vice Beach',1178,374),named('ocean-drive','Ocean Drive',1134,520),
    named('palm-heights','Palm Heights',1046,688),named('metro-international-airport','Metro International Airport',202,685),
    named('blackrock-prison','Blackrock Prison',632,848)
  ];
  const landmarks=[
    ['marina','Marina','marina',962,415],['safehouse','Westwood Safehouse','safehouse',236,213],
    ['armory','Metro Armory','armory',1071,346],['police-hq','Police HQ','police',694,309],
    ['central-bank','Central Bank','bank',495,295],['union-bank','Union Bank','bank',804,299],
    ['diamond-bank','Diamond Bank','bank',943,392],['airport-terminal','Metro Terminal','airport',319,709],
    ['ocean-drive','Ocean Drive Promenade','plaza',1131,526],['prison-gate','Blackrock Gate','prison',635,809],
    ['park-lake','Park Lake','park',662,549],['dock-cranes','Container Port','port',159,554],
    ['hills-beacon','North Hills Beacon','lighthouse',936,39],['stadium','Westwood Stadium','stadium',149,224],
    ['airport-runway','Runway 09–27','runway',237,822],['central-hospital','Metro Hospital','hospital',650,195],
    ['beach-hospital','Beach Hospital','hospital',1092,420],['airport-hospital','Airport Clinic','hospital',460,693],
    ['docks-depot','Freight Yard','rail',103,435],['docks-armory','Dockside Armory','armory',242,421],
    ['old-town-house','Old Town Safehouse','safehouse',1040,197],['palm-house','Palm Heights Estate','villa',907,685],
    ['palm-marina','Palm Heights Marina','marina',1110,724],['italy-plaza','Piazza Fontana','plaza',1004,333]
  ].map(([id,name,kind,x,y])=>named(id,name,x,y,{kind}));

  const guideways=[];
  function smooth(points){
    const result=[points[0]];
    for(let i=0;i<points.length-1;i++){
      const a=points[Math.max(i-1,0)], b=points[i], c=points[i+1], d=points[Math.min(i+2,points.length-1)];
      const steps=Math.max(1,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/23));
      for(let j=1;j<=steps;j++){
        const t=j/steps,t2=t*t,t3=t2*t;
        result.push([0,1].map(k=>(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(-a[k]+3*b[k]-3*c[k]+d[k])*t3)/2));
      }
    }
    return result;
  }
  function road(name,kind,coords,curved=false){
    const coordinates=pairs(coords);
    const line=curved?smooth(coordinates):coordinates;
    const halfWidth={avenue:6.35,street:4.35,scenic:4.75,bridge:6.05,lane:3.6}[kind];
    for(let i=1;i<line.length;i++){
      const a=toWorld(...line[i-1]),b=toWorld(...line[i]);
      if(Math.hypot(a.x-b.x,a.z-b.z)<.02)continue;
      guideways.push({a,b,name,kind,halfWidth,cuts:[0,1]});
    }
  }
  // The northwest suburbs, with a perimeter avenue and shorter neighborhood streets.
  road('Westwood Boulevard','avenue','38,231 48,169 71,137 103,119 170,117 239,120 308,117 364,126 391,147 377,190 368,228 353,249 284,247 223,252 147,253 88,249 38,231',true);
  road('Magnolia Avenue','avenue','49,190 114,185 175,184 234,184 295,181 376,185');
  road('Maple Street','street','95,123 90,161 88,249'); road('Waverly Street','street','174,117 174,184 187,208 187,252');
  road('Cedar Lane','street','242,120 237,160 234,184 228,250');
  road('Garden Street','street','310,117 302,150 295,181 291,247');
  road('Oak Lane','street','56,156 117,156 174,154 239,154 301,151 387,157');
  road('Stadium Road','street','39,221 87,220 108,211 112,202 164,202 183,211 229,213 294,213 370,209');
  road('Westwood Crossing','bridge','364,126 415,124 449,124 475,126');
  road('Harbor Viaduct','bridge','136,253 136,278 139,305');

  // The high ground in the north follows long, winding contours.
  road('Hillcrest Road','scenic','475,126 510,111 530,82 522,60 553,42 601,50 632,41 674,48 700,72 730,79 765,66 795,44 832,45 851,66 880,83 909,74 934,57 964,66 997,91 1031,93 1064,74 1100,83 1135,105 1173,101 1203,84 1236,94',true);
  road('North Hills Parkway','avenue','475,126 515,137 564,139 603,131 659,130 713,134 766,128 812,125 854,113 899,111 936,98 975,99 1014,113 1061,118 1101,112 1156,121 1200,117 1236,94',true);
  road('Summit Drive','scenic','552,135 590,109 611,83 601,50',true);
  road('Observatory Rise','scenic','713,134 739,110 765,96 765,66',true);
  road('Beacon Way','scenic','899,111 911,91 934,57 938,36',true);
  road('Laurel Bend','scenic','1099,112 1114,92 1114,62 1140,48 1170,54 1178,72 1203,84',true);
  road('Crescent Lane','scenic','658,130 661,102 675,87 700,72',true);

  // Connected financial district grid. The three canal crossings deliberately
  // enter at different elevations along the waterfront.
  road('Canal Street','avenue','475,126 455,157 446,197 440,236 434,283 441,329 454,375 485,391 553,393 621,394 687,390 744,392 793,384 808,351 808,318 815,270 815,226 810,184 809,151 812,125',true);
  road('Civic Avenue','avenue','449,178 497,176 552,175 600,175 650,176 704,176 758,176 809,178');
  road('Exchange Street','street','444,218 492,218 549,218 598,218 650,218 706,218 757,218 815,219');
  road('Grand Avenue','avenue','437,264 489,264 549,264 598,264 650,264 705,264 758,264 815,264');
  road('Commerce Street','street','437,316 487,316 549,316 598,316 650,316 705,316 758,316 808,316');
  road('Metro Boulevard','avenue','446,358 488,358 549,357 598,354 650,349 704,349 758,352 808,354');
  road('Market Street','street','497,135 497,176 492,218 489,264 487,316 488,358 487,391');
  road('Pearl Street','street','551,138 552,175 549,218 549,264 549,316 549,357 553,393');
  road('Broad Street','street','602,132 600,175 598,218 598,264 598,316 598,354 601,394');
  road('Central Avenue','avenue','659,130 650,176 650,218 650,264 650,316 650,349 650,392');
  road('Liberty Street','street','713,134 704,176 706,218 705,264 705,316 704,349 704,390');
  road('Tower Street','street','766,128 758,176 757,218 758,264 758,316 758,352 758,390');
  road('Freight Bridge','bridge','341,361 388,361 425,358 448,358');
  road('Italia Bridge','bridge','808,354 838,355 866,355 892,354');
  road('Old Town Crossing','bridge','812,220 839,218 867,220 893,221');
  road('Park Avenue Bridge','bridge','551,392 547,419 540,440 532,456');

  // Industry west of the channel and working piers along the southern wharf.
  road('Foundry Road','avenue','44,379 51,335 82,312 139,305 200,308 251,309 296,318 330,334 341,361 327,385 294,397 272,423 262,459 268,496 282,526 266,549',true);
  road('Iron Street','street','50,338 107,336 161,336 215,337 270,341 334,345');
  road('Mill Street','avenue','40,379 102,370 160,366 211,363 262,360 313,363 341,361');
  road('Railway Road','street','38,400 93,398 153,393 209,390 263,384 327,385');
  road('Pipeworks Lane','street','107,310 107,336 102,370 93,398');
  road('Rivet Street','street','160,306 161,336 160,366 153,393 142,425');
  road('Furnace Street','street','216,309 215,337 211,363 209,390 210,424');
  road('Steel Street','street','266,312 270,341 262,360 263,384 261,420');
  road('Dock Road','avenue','44,379 38,400 37,444 48,485 53,523 56,550 105,562 167,565 220,560 266,549',true);
  road('Cargo Way','avenue','38,429 88,427 142,425 210,424 266,420');
  road('Warehouse Row','street','43,467 97,461 147,461 206,463 262,460');
  road('Pier Road','street','52,511 99,511 146,510 207,510 274,510');
  road('Crane Lane','street','88,427 97,461 99,511 105,562');
  road('Anchor Street','street','142,425 147,461 146,510 167,565');
  road('Wharf Street','street','210,424 206,463 207,510 220,560');
  road('Docks–Park Bridge','bridge','270,488 313,480 345,477 385,480 413,491',true);
  road('Airport Causeway','bridge','266,549 283,571 296,602 295,630 304,656',true);

  // The island loop hugs a central lake; north-south shortcuts stay clear of water.
  road('Park Loop','scenic','413,491 424,469 457,457 496,453 532,456 578,451 622,449 666,453 705,450 753,457 788,471 808,496 809,520 788,542 754,557 729,578 690,596 651,600 610,601 568,595 528,582 495,571 461,574 430,559 413,531 413,491',true);
  road('Botanic Drive','scenic','424,469 447,487 473,501 517,499 562,482 608,475 648,477 680,491 712,499 751,495 789,478',true);
  road('Garden Walk','scenic','461,574 471,550 496,528 517,499 532,456',true);
  road('Lake Shore','scenic','495,571 519,550 542,529 572,516 613,511 649,507 686,511 722,518 754,536 754,557',true);
  road('Park Marina Bridge','bridge','808,496 849,484 892,476 940,475 995,477 1045,478',true);
  road('Terminal Bridge','bridge','430,559 415,581 409,608 399,630 399,651',true);
  road('Palm Channel Bridge','bridge','729,578 738,599 753,618 772,632 796,650',true);

  // Historic eastern blocks and the continuous Atlantic coast road.
  road('Old Town Ring','avenue','899,111 883,140 884,170 897,199 893,221 914,231 954,226 998,228 1041,225 1070,205 1082,175 1073,146 1061,118',true);
  road('Heritage Street','street','884,170 918,165 955,169 992,165 1031,169 1079,170');
  road('Church Lane','street','935,100 929,132 918,165 925,195 914,231');
  road('Clocktower Street','street','975,99 955,133 955,169 956,195 954,226');
  road('Corte Street','street','1014,113 997,138 992,165 1008,198 998,228');
  road('Bellevue Lane','street','888,142 929,132 955,133 997,138 1073,146');
  road('Lantern Lane','street','897,199 925,195 956,195 1008,198 1070,205');
  road('Atlantic Highway','avenue','1156,121 1127,151 1116,182 1119,215 1140,250 1155,284 1179,321 1193,363 1207,396 1200,421 1176,449 1160,480 1156,509 1166,542 1164,574 1151,603 1156,634 1175,660 1198,685 1208,713 1181,733',true);
  road('Coastal Boulevard','avenue','1070,205 1083,237 1083,274 1095,308 1106,342 1107,379 1091,412 1061,440 1045,478 1037,509 1042,544 1054,578 1036,603 1008,628 978,650 950,672 931,705 908,749',true);
  road('Via Roma','avenue','893,221 888,258 879,294 877,326 892,354 925,365 964,366 1001,375 1032,390 1061,415 1061,440',true);
  road('Via Venezia','street','888,258 928,259 967,258 1008,259 1050,261 1083,260');
  road('Via Napoli','street','879,294 929,294 968,296 1010,294 1056,295 1091,294');
  road('Via San Marco','street','877,326 925,328 968,330 1004,332 1055,333 1103,333');
  road('Marina Quay','street','892,354 909,380 937,402 971,406 1004,411 1034,423 1061,440',true);
  road('Olive Lane','street','914,231 928,259 929,294 925,328 925,365 937,402');
  road('Market Lane','street','954,226 967,258 968,296 968,330 964,366 971,406');
  road('Piazza Street','street','998,228 1008,259 1010,294 1004,332 1001,375 1004,411');
  road('Basilica Road','street','1041,225 1050,261 1056,295 1055,333 1032,390');
  road('Beach Access','street','1082,175 1116,182');road('Sunrise Street','street','1083,237 1111,242 1140,250');
  road('Seaglass Avenue','street','1093,301 1125,296 1155,284');road('Coral Street','street','1106,342 1141,336 1180,324');
  road('Hotel Drive','street','1107,379 1140,377 1195,370');road('Beachfront Road','street','1091,412 1137,415 1200,421');
  road('Ocean Court','street','1061,440 1111,452 1176,449');road('Ocean Mall','street','1045,478 1104,482 1160,480');
  road('Boardwalk Way','street','1041,538 1104,535 1166,542');road('Surf Street','street','1054,578 1107,587 1164,574');
  road('Beach Road','scenic','1111,242 1131,269 1125,296 1141,336 1140,377 1137,415 1111,452 1104,482 1107,508 1104,535 1107,587',true);

  // Waterfront estates, airport service roads and Blackrock's guarded access span.
  road('Palm Heights Drive','avenue','796,650 835,637 872,630 911,620 950,609 989,601 1036,603 1080,608 1117,619 1156,634',true);
  road('Yacht Club Drive','scenic','796,650 772,674 760,707 775,732 807,745 836,758 871,761 908,749 951,744 985,743 1013,725 1054,710 1094,708 1138,716 1181,733',true);
  road('Estate Avenue','street','772,674 815,677 860,672 909,665 950,672 1000,675 1042,679 1087,677 1136,667 1175,660',true);
  road('Bay Street','street','835,637 836,655 815,677 809,711 807,745',true);
  road('Palm Vista','street','911,620 889,644 860,672 858,715 871,761',true);
  road('Grove Street','street','1008,628 1011,651 1000,675 1013,725',true);
  road('Regatta Road','street','1080,608 1064,640 1042,679 1054,710',true);
  road('Lagoon Lane','street','1117,619 1118,645 1136,667 1138,716',true);
  road('Silver Quay','street','775,732 809,711 858,715 931,705 1002,706 1054,710');
  road('Airport–Palm Tollway','bridge','516,689 553,678 591,670 632,671 667,679 711,688 749,684 772,674',true);
  road('Airport Express','avenue','72,675 117,657 166,653 216,652 262,653 304,656 348,655 399,651 447,662 488,672 516,689 514,715 492,735 462,749 427,761',true);
  road('Terminal Avenue','avenue','72,675 57,698 64,720 97,737 140,735 186,726 232,712 276,700 320,692 359,687 398,684 442,690 479,702 514,715',true);
  road('Hangar Road','street','97,737 110,713 117,691 117,657',true);
  road('Airfreight Street','street','216,652 211,674 205,697 186,726',true);
  road('Arrivals Drive','street','304,656 304,672 320,692 348,708 384,714 416,709 442,690 447,662',true);
  road('Service Loop','street','186,726 191,756 207,786 224,824 242,842 275,826 313,813 349,798 390,781 427,761 410,743 383,737 355,748 318,763 282,777 249,788 224,798 207,786',true);
  road('Blackrock Causeway','bridge','760,707 744,728 717,746 691,759 667,776 649,798 635,810',true);
  road('Blackrock Ring','street','635,810 669,811 700,824 718,847 717,870 695,886 663,892 628,889 595,897 560,886 542,866 547,842 568,822 601,815 635,810',true);
  road('Blackrock Gate','lane','635,810 635,828 633,847');

  // Split intersecting centerlines before building the routing graph. Each crossing
  // becomes a shared node, including intersections along winding roads.
  const cross=(ax,az,bx,bz)=>ax*bz-az*bx;
  for(let i=0;i<guideways.length;i++){
    const s=guideways[i], dx=s.b.x-s.a.x, dz=s.b.z-s.a.z;
    for(let j=i+1;j<guideways.length;j++){
      const r=guideways[j],rx=r.b.x-r.a.x,rz=r.b.z-r.a.z;
      if(Math.max(s.a.x,s.b.x)+.015<Math.min(r.a.x,r.b.x)||Math.max(r.a.x,r.b.x)+.015<Math.min(s.a.x,s.b.x)||
        Math.max(s.a.z,s.b.z)+.015<Math.min(r.a.z,r.b.z)||Math.max(r.a.z,r.b.z)+.015<Math.min(s.a.z,s.b.z))continue;
      const den=cross(dx,dz,rx,rz);if(Math.abs(den)<1e-9)continue;
      const qx=r.a.x-s.a.x,qz=r.a.z-s.a.z,t=cross(qx,qz,rx,rz)/den,u=cross(qx,qz,dx,dz)/den;
      if(t>=-.00001&&t<=1.00001&&u>=-.00001&&u<=1.00001){
        s.cuts.push(Math.min(1,Math.max(0,t)));r.cuts.push(Math.min(1,Math.max(0,u)));
      }
    }
  }
  // Side streets ending against an avenue join its centerline even when they
  // terminate on the painted edge of a curved carriageway.
  const ends = [];
  for(const raw of guideways)ends.push(raw.a,raw.b);
  for(const raw of guideways) {
    for(const p of ends){
      const dx=raw.b.x-raw.a.x,dz=raw.b.z-raw.a.z;
      const t=((p.x-raw.a.x)*dx+(p.z-raw.a.z)*dz)/(dx*dx+dz*dz);
      if(t>.001&&t<.999 && Math.hypot(p.x-raw.a.x-t*dx,p.z-raw.a.z-t*dz)<1.8)raw.cuts.push(t);
    }
  }
  const nodes=[],roads=[], cells=new Map(),edgeKeys=new Set();
  const key=(x,z)=>x+','+z;
  function node(x,z){
    const i=Math.floor(x/2),j=Math.floor(z/2);
    for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
      const bucket=cells.get(key(u,v));if(!bucket)continue;
      for(const n of bucket)if(Math.hypot(n.x-x,n.z-z)<1.85)return n;
    }
    const entry={id:nodes.length,x,z,edges:[]};nodes.push(entry);
    const id=key(i,j);if(!cells.has(id))cells.set(id,[]);cells.get(id).push(entry);return entry;
  }
  for(const raw of guideways){
    const cuts=raw.cuts.sort((a,b)=>a-b), dx=raw.b.x-raw.a.x,dz=raw.b.z-raw.a.z;
    let a=node(raw.a.x,raw.a.z);
    for(let i=1;i<cuts.length;i++){
      const t=cuts[i],b=node(raw.a.x+t*dx,raw.a.z+t*dz);
      if(a.id===b.id)continue;
      const hash=key(Math.min(a.id,b.id),Math.max(a.id,b.id));
      if(!edgeKeys.has(hash)){
        edgeKeys.add(hash);
        const road={id:roads.length,a,b,halfWidth:raw.halfWidth,length:Math.hypot(b.x-a.x,b.z-a.z),name:raw.name,kind:raw.kind,bridge:raw.kind==='bridge'};
        roads.push(road);a.edges.push(road);b.edges.push(road);
      }
      a=b;
    }
  }

  const bucketSize=32,roadCells=new Map();
  for(const seg of roads){
    const margin=seg.halfWidth+6;
    for(let i=Math.floor((Math.min(seg.a.x,seg.b.x)-margin)/bucketSize);i<=Math.floor((Math.max(seg.a.x,seg.b.x)+margin)/bucketSize);i++){
      for(let j=Math.floor((Math.min(seg.a.z,seg.b.z)-margin)/bucketSize);j<=Math.floor((Math.max(seg.a.z,seg.b.z)+margin)/bucketSize);j++){
        const id=key(i,j);if(!roadCells.has(id))roadCells.set(id,[]);roadCells.get(id).push(seg);
      }
    }
  }
  function projection(seg,x,z){
    const dx=seg.b.x-seg.a.x,dz=seg.b.z-seg.a.z;
    const t=Math.min(1,Math.max(0,((x-seg.a.x)*dx+(z-seg.a.z)*dz)/(seg.length*seg.length)));
    const px=seg.a.x+t*dx,pz=seg.a.z+t*dz;
    return {x:px,z:pz,t,segment:seg,distance:Math.hypot(x-px,z-pz)};
  }
  const localRoads=(x,z)=>roadCells.get(key(Math.floor(x/bucketSize),Math.floor(z/bucketSize)))||[];
  function nearestRoad(x,z){
    let best=null;
    function visit(list){for(const s of list){const p=projection(s,x,z);if(!best||p.distance<best.distance)best=p;}}
    visit(localRoads(x,z));
    // Every segment within 8 m is indexed in this cell. Off-road queries can
    // originate in open water or buildings and therefore search the full graph.
    if(!best||best.distance>8)visit(roads);
    return best;
  }
  function onRoad(x,z,margin=0){
    const candidates=margin>6?roads:localRoads(x,z);
    for(const seg of candidates){
      if(projection(seg,x,z).distance<=seg.halfWidth+margin)return true;
    }
    return false;
  }
  function roadFrame(p){
    const near=nearestRoad(p.x,p.z),s=near.segment;
    return {...near,a:Math.atan2(s.b.x-s.a.x,s.b.z-s.a.z)};
  }
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  function route(from,to){
    if(!from||!to)return [];
    const first=nearestRoad(from.x,from.z),last=nearestRoad(to.x,to.z);
    let path=[];
    if(first.segment!==last.segment){
      const n=nodes.length,cost=new Float64Array(n).fill(Infinity),parent=new Int32Array(n).fill(-1),closed=new Uint8Array(n),heap=[];
      function insert(id){
        const f=cost[id]+dist(nodes[id],last),item={id,f};let i=heap.length;heap.push(item);
        while(i>0){const p=(i-1)>>1;if(heap[p].f<=f)break;heap[i]=heap[p];i=p;}heap[i]=item;
      }
      function pop(){
        const head=heap[0],tail=heap.pop();if(!heap.length)return head.id;
        let i=0;
        while(i*2+1<heap.length){
          let c=i*2+1;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;
          if(heap[c].f>=tail.f)break;heap[i]=heap[c];i=c;
        }
        heap[i]=tail;return head.id;
      }
      for(const s of [first.segment.a, first.segment.b]){cost[s.id]=dist(first,s);insert(s.id);}
      let goal=-1;
      while(heap.length){
        const id=pop();if(closed[id])continue;closed[id]=1;
        const curr=nodes[id];
        if(curr===last.segment.a || curr===last.segment.b){goal=id;break;}
        for(const e of curr.edges){
          const next=e.a===curr?e.b:e.a,g=cost[id]+e.length;
          if(!closed[next.id]&&g<cost[next.id]){cost[next.id]=g;parent[next.id]=id;insert(next.id);}
        }
      }
      if(goal===-1)return [];
      for(let id=goal;id!==-1;id=parent[id])path.push(nodes[id]);path.reverse();
    }
    const clean=[];
    for(const p of [from,first,...path,last,to])if(!clean.length||dist(p,clean[clean.length-1])>.05)clean.push({x:p.x,z:p.z});
    return clean;
  }
  // The island boundaries are stronger district boundaries than straight-line
  // proximity (especially around the airport and the park's waterfront).
  function district(p){
    let pick;
    if(contains(land[1],p.x,p.z))return districts[0];
    if(contains(land[2],p.x,p.z))return toMap(p.x,p.z).v<412?districts[5]:districts[6];
    if(contains(land[3],p.x,p.z))return districts[7];
    if(contains(land[4],p.x,p.z))return districts[11];
    if(contains(land[5],p.x,p.z))return districts[12];
    if(contains(land[0],p.x,p.z)){
      const {u,v}=toMap(p.x,p.z);
      if(v<127)return districts[1];
      if(v>594)return districts[10];
      if(v>434)return districts[9];
      if(u>1074)return districts[8];
      if(u>850)return v<237?districts[2]:districts[4];
      return districts[3];
    }
    for(const d of districts)if(!pick||dist(d,p)<dist(pick,p))pick=d;
    return pick;
  }

  const stations=[
    named('airport','Airport',399,651),named('central-park','Central Park',470,484),named('downtown','Downtown',640,349),
    named('little-italy','Little Italy',892,354),named('vice-beach','Vice Beach',1033,467),named('palm-heights','Palm Heights',943,610),
    named('industrial','Industrial',255,362),named('westwood','Westwood',283,235),named('old-town','Old Town',963,226),named('north-hills','North Hills',942,90)
  ];
  function metro(id,color,coords,stops){
    return {id,color,points:smooth(pairs(coords)).map(([u,v])=>toWorld(u,v)),stations:stops.map(i=>stations[i])};
  }
  const lines=[
    metro('M1','#3696ff','399,651 408,614 416,581 433,549 444,516 470,484 502,479 535,455 576,439 611,413 628,384 640,349 678,349 723,350 766,356 812,362 854,359 892,354 935,357 985,363 1029,377 1049,406 1047,439 1033,467 1019,500 1020,533 1036,566 1028,592 1004,604 976,607 943,610',[0,1,2,3,4,5]),
    metro('M2','#77ce50','283,235 256,235 225,244 209,265 205,292 208,330 225,351 255,362 307,362 357,361 407,360 455,360 509,360 554,357 596,348 640,349',[7,6,2]),
    metro('M3','#f83d9e','640,349 682,351 725,352 774,357 821,359 845,345 857,312 870,279 889,251 917,233 941,227 963,226 942,222 910,216 881,196 867,167 850,149 829,140 800,137 771,140 753,156 749,189 749,226 749,267 749,307 749,342',[2,8]),
    // The uphill branch peels away before the loop descends into Downtown.
    metro('M3','#f83d9e','800,137 829,135 852,127 872,106 895,94 919,90 942,90',[9])
  ];
  window.MetroWorld={toWorld,toMap,land,water,roads,nodes,districts,stations,lines,landmarks,route,nearestRoad,onRoad,isLand,district,roadFrame};
})();
