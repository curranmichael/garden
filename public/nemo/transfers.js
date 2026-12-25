// For pictures on different rows or with staggered borders, open a
// temporary pair at one print scale. Align the bottoms of the stepped
// columns. Return the screen position of each end of the journey.
function pairedFrames({ctx,frame,shade,a,b,width,height},t,poses,alignFeet=true) {
  const open = ramp(t,.04,.34), close = ramp(t,.66,.96)
  const fit = Math.min((width-24)/(a.pw+b.pw),height/Math.max(a.ph,b.ph))
  const sa = mix(a.scale,fit,open), sb = mix(fit,b.scale,close)
  const span = (a.pw*sa+b.pw*sb)/2+9
  const left = -mix((b.pw*sb+9)*open/2,span,close)
  const tall = Math.max(a.ph*sa,b.ph*sb)
  return [a,b].map((tile,i) => {
    const pose = poses[i], scale = i ? sb : sa
    const dx = left+i*span
    const dy = alignFeet ? (tall-tile.ph*scale)*open*(1-close)/2 : 0
    ctx.save()
    ctx.globalAlpha = i ? open : 1-close
    frame({...tile,scale},dx,dy)
    // Replace ink at the opacity of the paper. Fading twice leaves
    // a second Nemo in the dimmer picture.
    ctx.globalCompositeOperation = 'source-atop'
    ctx.globalAlpha = 1
    pose.patch(ctx)
    shade(tile.path,1)
    ctx.restore()
    return {size:1,...pose,scale,cx:dx+(pose.x-tile.left-tile.pw/2)*scale,cy:dy+(pose.y-tile.top-tile.ph/2)*scale}
  })
}

function relay(scene,t,n,prepare,lift,turn,beats=1,finish=-.63) {
  const {ctx,scan,poses,frame,a,b,width,height,density} = scene
  if (!t || t === 1) {
    const tile = t ? b : a
    frame(tile)
    return scene.shade(tile.path,1)
  }
  const u = ramp(t,.13,.87)
  const [p,q] = pairedFrames(scene,t,[n,n+1].map(i => {
    if (!poses.has(i)) poses.set(i,prepare(scan,i))
    return poses.get(i)
  }))
  const pose = u < .5 ? p : q
  const size = mix(p.scale*p.size,q.scale*q.size,u)/pose.size
  const step = Math.sin(beats*Math.PI*u)
  ctx.setTransform(density,0,0,density,0,0)
  ctx.translate(width/2+mix(p.cx,q.cx,u),height/2+6+mix(p.cy,q.cy,u)-lift*step*step*size)
  ctx.rotate(step*turn*(u < .5 ? 1 : finish))
  ctx.scale(size,size)
  ctx.translate(-pose.x,-pose.y)
  ctx.clip(pose.path,'evenodd')
  ctx.drawImage(scan,0,0)
}

// Five short steps along the caps.
function forestWalk(scan,n) {
  const first = n === 7
  const path = new Path2D(cutouts['1905-10-22'][n][0][1])
  const patch = backing(path,first ? [1051,1516,90,162] : [1415,1662,145,238],c => {
    if (first) {
      c.drawImage(scan,1126,1482,90,162,1051,1516,90,162)
    } else {
      c.drawImage(scan,1341,1308,144,225,1415,1662,145,238)
      c.drawImage(scan,1511,1788,116,110,1418,1785,120,115)
    }
  })
  return {x:first ? 1092 : 1463,y:first ? 1656 : 1873,size:first ? 131 : 196,path,patch}
}

function tipCap(scan,n) {
  const first = n === 10
  const path = new Path2D(cutouts['1905-10-22'][n][first ? 1 : 2][1])
  const patch = backing(path,first ? [453,1693,265,241] : [929,1840,258,219],c => {
    if (first) c.drawImage(scan,447,1487,242,224,453,1693,265,241)
    else c.drawImage(scan,969,1729,228,138,929,1840,258,219)
  })
  return {x:first ? 579 : 1057,y:first ? 1810 : 1948,size:first ? 236 : 217,path,patch}
}

// Continue the bed rail, folded sheet and crosshatching on the whale.
function stepOff(scan,n) {
  const first = n === 6
  const path = new Path2D(cutouts['1905-11-05'][n][0][1])
  const patch = backing(path,first ? [903,1067,229,228] : [1308,1067,197,198],c => {
    c.drawImage(scan,0,0)
    if (first) {
      c.drawImage(scan,898,1067,65,77,903,1067,130,88)
      c.save()
      c.transform(1,0,-.21,1,1004,1071)
      c.drawImage(scan,1004,1071,39,14,0,0,39,94)
      c.restore()
      c.drawImage(scan,864,1177,55,101,903,1166,78,118)
      c.save()
      c.clip(new Path2D('M920 1151Q1040 1176 1136 1116V1295H952Z'))
      c.drawImage(scan,1056,1148,85,61,1004,1134,128,108)
      c.transform(-1,0,0,1,2008,0)
      c.drawImage(scan,1056,1148,66,65,1004,1134,86,118)
      c.restore()
      c.clip(new Path2D('M930 1280Q994 1239 1134 1206V1300H930Z'))
      c.transform(1,-.32,0,1,930,1262)
      c.drawImage(scan,1497,1219,145,60,0,0,205,100)
    } else {
      c.drawImage(scan,1288,1067,67,74,1340,1067,86,74)
      c.drawImage(scan,1182,1123,168,87,1308,1123,197,94)
      c.clip(new Path2D('M1308 1219Q1388 1186 1505 1206V1265H1308Z'))
      c.transform(1,-.22,0,1,1308,1215)
      c.drawImage(scan,1494,1228,144,85,0,-24,197,136)
    }
  })
  return {x:first ? 1000 : 1384,y:first ? 1115 : 1112,size:first ? 179 : 163,path,patch}
}

// Follow the drifting pose from castOff, then restore the two crab legs.
function sweptAway(scan,n) {
  if (n === 9) return castOff(scan,n)
  const path = new Path2D(cutouts['1905-11-05'][n][0][1])
  const patch = backing(path,[1396,1562,266,254],c => {
    for (let y=1562;y<1816;y+=36) c.drawImage(scan,1269,1679,122,36,1396,y,266,36)
    c.save()
    c.clip(new Path2D('M1458 1599Q1531 1594 1634 1690L1659 1722L1620 1702L1541 1646L1456 1625Z'))
    c.drawImage(scan,1463,1600,35,34,1460,1598,80,45)
    c.drawImage(scan,1575,1632,54,46,1531,1610,100,89)
    c.drawImage(scan,1632,1680,26,37,1627,1683,36,43)
    c.restore()
    c.clip(new Path2D('M1417 1683L1443 1698L1466 1748L1452 1787L1434 1774L1443 1750Z M1460 1654L1499 1661L1520 1741L1499 1786L1477 1788L1493 1742Z'))
    for (let y=1653;y<1723;y+=35) c.drawImage(scan,1462,1601,36,31,1417,y,106,35)
    c.drawImage(scan,1436,1759,84,46,1417,1723,108,68)
  })
  return {x:1527,y:1693,path,patch}
}

// Nemo comes up the steps, then tips forward to collect his permit.
function enterGates(scan,n) {
  const [x,y,box,outline] = {
    2:[421,612,[367,486,128,220],cutouts['1906-03-04'][2][0][1]],
    3:[1242,658,[1198,525,107,229],'M1227 557L1232 543L1234 531L1241 540L1248 532L1250 539L1262 531L1258 539L1274 544L1266 546Q1279 556 1262 582L1270 589L1276 585L1278 578L1283 578L1290 590L1286 602L1271 615L1265 656L1266 674L1253 736L1256 750H1205Q1201 745 1222 740L1222 736L1216 732L1209 700L1207 665L1202 655L1215 609L1219 599L1232 586L1233 582L1225 578L1225 562Z'],
    4:[282,1037,[218,887,127,255],cutouts['1906-03-04'][4][1][1]],
    5:[773,1041,[735,890,119,256],'M743 901L750 902L743 896L759 900L763 904L768 898L772 905L781 904Q792 918 790 926L796 932L797 943L790 952L810 972L827 965L837 960L841 967L848 977L830 989L811 998L804 998L803 1083L796 1105L801 1117L805 1131L776 1139L763 1140L759 1112L754 1093L749 986Q750 969 758 947L742 942L738 929L742 923L736 920L741 916L735 913L748 909Z'],
  }[n]
  const path = new Path2D(outline)
  const erase = new Path2D(path)
  if (n === 2) erase.rect(440,641,33,44)
  if (n === 4) erase.rect(226,1120,94,11)
  if (n === 5) erase.rect(768,1074,79,65)
  const patch = backing(erase,box,c => {
    c.drawImage(scan,0,0)
    if (n === 2) {
      c.drawImage(scan,398,456,58,39,398,484,58,66)
      c.drawImage(scan,460,467,19,157,456,485,24,138)
      for (let i=367; i<452; i+=30) c.drawImage(scan,354,543,22,80,i,544,30,78)
      c.drawImage(scan,487,617,130,94,367,605,130,91)
    } else if (n === 3) {
      c.drawImage(scan,1393,519,54,138,1210,520,91,138)
      c.drawImage(scan,1277,621,41,59,1200,617,78,59)
      c.drawImage(scan,1276,683,36,50,1198,676,80,78)
    } else if (n === 4) {
      c.drawImage(scan,122,930,103,190,242,930,103,190)
      c.drawImage(scan,214,877,40,58,245,877,92,58)
      c.drawImage(scan,135,1111,80,27,220,1111,112,27)
    } else {
      c.drawImage(scan,808,1002,22,54,739,958,104,141)
      c.drawImage(scan,851,1100,86,51,748,1086,110,56)
      c.save()
      c.transform(1,.136,0,1,738,1055)
      c.drawImage(scan,810,1059,15,21,0,0,119,21)
      c.restore()
      c.drawImage(scan,680,907,12,67,735,904,122,73)
      c.drawImage(scan,700,890,31,11,736,888,55,16)
      c.clip(new Path2D('M775 894L780 882H850V960L811 960L796 939L793 923L790 916L792 905L775 899Z M838 980L846 978L838 969L850 950H870V1004H840V1058H830V988Z'))
      c.drawImage(scan,0,0)
    }
  })
  const climbing = {x:421,y:612,path:new Path2D(cutouts['1906-03-04'][2][0][1])}
  function step(ctx,a,b,u) {
    const pose = u < .15 ? a : u < .77 ? climbing : b
    const beat = Math.PI*(n < 4 ? 6 : 4)*u
    const bob = Math.sin(beat)**2
    ctx.save()
    ctx.translate(mix(a.x,b.x,u),mix(a.y,b.y,u)-15*bob)
    ctx.transform(1,0,-.16*Math.sin(2*beat),1,0,0)
    ctx.translate(-pose.x,-pose.y)
    ctx.clip(pose.path,'evenodd')
    ctx.drawImage(scan,0,0)
    ctx.restore()
    ctx.clip(new Path2D(n < 4 ? 'M900 380H1030V523H900Z' : 'M694 936H735V976H694Z'))
    ctx.drawImage(scan,0,0)
  }
  return {x,y,path,patch,step}
}

// The same bed, banking past the first little moon. Leave the loose
// slats in the sky and follow the middle of the frame across the row break.
function bank(scan,n) {
  const first = n === 5
  const path = new Path2D(cutouts['1905-12-03'][n][first ? 0 : 1][1])
  const box = first ? [1282,403,391,308] : [16,849,402,405]
  const sky = first ? [1518,409,107,104] : [247,835,89,128]
  const patch = backing(path,box,c => {
    c.drawImage(scan,...sky,...box)
    if (!scan.src.startsWith('file:')) patchPaper(scan,path,box,sky)(c)
    c.clip(new Path2D(first
      ? 'M1356 647L1415 647L1430 723H1356Z M1460 657H1496V736H1460Z M1514 700L1542 649L1564 704Z'
      : 'M419 1007Q299 1114 278 1255H420Z M112 1200L160 1153V1175L112 1214Z'))
    c.drawImage(scan,0,0)
  })
  return {x:first ? 1474 : 199,y:first ? 566 : 1079,size:first ? 370 : 366,path,patch}
}

// Across the top of the circular inset the little moon doubles in
// diameter. Follow the grin in front of the still-unread central panel.
function orbit(scene,t) {
  const {ctx,scan} = scene
  openSheet(scene,t,[0,33.71,100,57.3,'M0 33.71H100V57.3H83.4C83.3 45 68.6 36 50 36C31 36 15.9 45 15.9 55.6V57.3H0Z'])
  const u = ramp(t,.17,.83)
  if (!u || u === 1) return
  const paths = cutouts['1905-12-03']
  const small = new Path2D(paths[6][0][1]), large = new Path2D(paths[7][0][1])
  reveal(scene,'small',small,[371,812,100,97],c => c.drawImage(scan,264,827,100,97,371,812,100,97))
  reveal(scene,'large',large,[1149,810,171,162],c => {
    c.drawImage(scan,0,0)
    c.clip(new Path2D('M1149 810H1320V972H1239Q1192 936 1149 920Z'))
    c.drawImage(scan,1438,823,147,92,1149,810,171,162)
  })
  const big = u >= .5
  const scale = mix(39,72,u)/(big ? 72 : 39)
  ctx.translate(mix(421,1237,u),mix(860,887,u)+35*Math.sin(Math.PI*u))
  ctx.rotate(.16*Math.sin(2*Math.PI*u))
  ctx.scale(scale,scale)
  ctx.translate(big ? -1237 : -421,big ? -887 : -860)
  ctx.clip(big ? large : small)
  ctx.drawImage(scan,0,0)
}

// He turns his head on the approach and plants one boot on the first leaf.
function firstLeaf(scan,n) {
  const before = n === 2
  const path = new Path2D(before
    ? 'M160 888Q176 885 225 925L231 928L236 934L247 933L256 963L245 983L241 995L268 1011L277 1041L286 1047L284 1074L276 1079L283 1116L268 1123L267 1147L252 1167L245 1223L260 1232L267 1240L259 1247L226 1251L221 1244L208 1242L205 1160L198 1139L203 1121L198 1107L197 1082L181 1063L186 1021L184 1010L212 995L198 982L202 951L217 936Z'
    : 'M947 897Q954 896 967 926L991 982L996 991L993 1008L990 1022L991 1036L989 1049L982 1049L975 1058L968 1056L968 1065L974 1077L986 1081L991 1085L991 1111L981 1118L980 1151L1001 1153L1024 1179L1013 1200L1014 1252L1034 1261Q1050 1262 1044 1281L990 1278L983 1200L964 1202L950 1248L944 1252L935 1304Q948 1321 959 1323Q969 1333 961 1340L915 1336L907 1288L913 1244L903 1220L910 1203L907 1165L905 1139L891 1128L902 1080L913 1068L899 1058L945 1038L938 1031L936 1010L947 1004L950 987Q966 976 978 978L948 922Z')
  const erase = new Path2D(path)
  if (before) erase.rect(231,1225,75,25)
  const patch = backing(erase,before ? [154,877,172,386] : [881,888,178,464],c => {
    c.drawImage(scan,0,0)
    if (before) {
      c.drawImage(scan,285,891,123,143,154,881,140,153)
      c.drawImage(scan,290,969,143,164,154,1014,145,171)
      c.drawImage(scan,320,1194,175,95,154,1162,175,95)
    } else {
      c.drawImage(scan,806,946,89,239,880,942,108,240)
      c.drawImage(scan,924,792,97,20,922,893,101,373)
      c.drawImage(scan,928,719,95,73,923,1055,100,79)
      c.save()
      c.clip(new Path2D('M1024 1165Q975 1162 959 1204L1029 1210Z M940 1247Q982 1220 1039 1243L1055 1298L951 1297Z'))
      c.drawImage(scan,1026,1166,61,46,959,1164,87,48)
      c.drawImage(scan,957,873,67,25,937,1226,121,74)
      c.restore()
      c.drawImage(scan,773,1182,77,112,888,1182,34,112)
      c.drawImage(scan,924,792,22,20,922,1240,20,64)
      c.drawImage(scan,968,1301,36,38,899,1290,68,51)
      c.save()
      c.clip(new Path2D('M892 1142L930 1109L941 1103L945 1112L896 1153Z'))
      c.drawImage(scan,935,725,55,55,892,1098,55,55)
      c.restore()
      c.clip(new Path2D('M915 934L960 951L970 962L944 980H915Z'))
      c.drawImage(scan,0,0)
    }
  })
  const foreground = new Path2D('M650 862Q653 846 670 846H757Q770 846 770 862V929L730 946L726 958L719 946L667 947Q650 947 650 932Z')
  // Nemo walks behind the princess on the way to the first leaf.
  foreground.addPath(new Path2D('M703 1015Q713 1002 731 1001Q738 971 777 970Q808 968 813 985L844 1006L794 1010L799 1023L795 1044L776 1048L780 1059L802 1074L784 1110L760 1160L747 1256L750 1307L762 1326Q685 1359 602 1327L602 1309Q648 1278 692 1166L713 1124L719 1087Q712 1057 752 1053L760 1041L742 1041L731 1025L717 1027Z'))
  return {x:before ? 226 : 961,y:before ? 1090 : 1151,lift:12,turn:.19,tuck:.08,path,patch,foreground}
}

// Tip the runners into the air and land them against the clock tower.
function roofRun(scan,n) {
  const parts = cutouts['1905-12-24'][n]
  const first = n === 8
  const path = new Path2D(first
    ? 'M51 1275L56 1271L87 1277Q195 1223 210 1238Q267 1254 274 1323Q279 1374 247 1401L253 1434L269 1448Q311 1460 313 1428L318 1443Q333 1417 304 1399L270 1393Q262 1374 293 1370Q293 1338 308 1337Q348 1344 332 1363L321 1357Q309 1372 334 1389Q373 1421 355 1478L328 1507Q303 1535 243 1523L69 1450L112 1405L80 1394L111 1391L92 1352L47 1349L33 1306L66 1291Z M116 1408L81 1447L99 1446L126 1414Z M132 1416L105 1437L159 1457Q174 1457 175 1431Z M179 1430L169 1456L200 1440Z M184 1453Q153 1473 226 1496Q268 1472 239 1458L213 1446Z M252 1467Q235 1496 266 1505Q315 1521 304 1479Z M312 1479L310 1501L342 1479L334 1467Z M259 1403L274 1441L307 1442Q313 1409 290 1400Z'
    : parts[0][1])
  if (!first) path.addPath(new Path2D('M525 1403Q533 1388 599 1374L618 1375L607 1364L604 1350L604 1327L612 1311Q526 1340 529 1401Z M681 1326L664 1340L671 1367L676 1380L675 1394L702 1411L705 1410Q732 1363 681 1326Z'))
  const balloon = new Path2D('M267 1211L333 1205V1250L288 1255L279 1270L278 1254L267 1249Z')
  const mask = new Path2D(path)
  if (first) mask.addPath(new Path2D('M248 1326L520 1372V1542L462 1544L409 1505L358 1508L290 1410Z'))
  else mask.addPath(new Path2D('M529 1352L704 1289L813 1360L839 1460L636 1570L529 1440Z'))
  const patch = backing(mask,first ? [5,1210,515,344] : [529,1233,316,337],c => {
    c.drawImage(scan,0,0)
    if (first) {
      for (let x=146;x<519;x+=34) for (let y=1224;y<1395;y+=34)
        c.drawImage(scan,405+(x+y)%73,1212+(3*x+y)%91,34,34,x,y,35,35)
      for (let x=5;x<146;x+=24) for (let y=1221;y<1395;y+=19)
        c.drawImage(scan,Math.min(115,x+4+(x+y)%9),1214+y%7,24,19,x,y,25,20)
      for (let x=16;x<518;x+=59) c.drawImage(scan,357,1394,43,65,x,1395,59,76)
      c.drawImage(scan,0,1483,145,87,32,1452,248,118)
      c.drawImage(scan,288,1500,169,66,272,1470,184,88)
      c.drawImage(scan,1673,1478,47,60,456,1470,66,94)
    } else {
      for (let x=528;x<852;x+=39) for (let y=1232;y<1540;y+=43)
        c.drawImage(scan,720,1356,39,44,x,y,39,43)
      c.save()
      c.clip(new Path2D('M528 1531L848 1390V1570H528Z'))
      for (let x=528;x<852;x+=110) for (let y=1380;y<1570;y+=77)
        c.drawImage(scan,877,1486,110,77,x,y,110,77)
      c.restore()
    }
  })
  function step(ctx,a,b,t) {
    const beat = Math.sin(Math.PI*t), angle = -.65*(t < .5 ? t : t-1), s = 1-.13*beat
    const x = mix(a.x,b.x,t), y = mix(a.y,b.y,t)-31*beat
    const dx = first ? 170 : 160, dy = first ? 73 : -16
    const tip = x+s*(Math.cos(angle)*dx-Math.sin(angle)*dy)
    const edge = y+s*(Math.cos(angle)*dy+Math.sin(angle)*dx)
    // The printed tassels run taut from the bow to the same harness.
    ctx.save()
    ctx.translate(tip,edge)
    ctx.rotate(Math.atan2(1372-edge,847-tip))
    const length = Math.hypot(847-tip,1372-edge)
    ctx.beginPath()
    ctx.rect(0,-9,length,53)
    ctx.clip()
    for (let i=0;i<length;i+=153) {
      ctx.save()
      ctx.translate(i,0)
      ctx.rotate(.197)
      ctx.translate(-843,-1374)
      ctx.clip(new Path2D('M843 1368L998 1336V1347L978 1367L965 1366L950 1375L933 1372L922 1385L904 1391L891 1380L879 1399L854 1381L843 1377Z'))
      ctx.drawImage(scan,0,0)
      ctx.restore()
    }
    ctx.restore()
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(angle)
    ctx.scale(s,s)
    ctx.translate(first ? -a.x : -b.x,first ? -a.y : -b.y)
    ctx.clip(path,'evenodd')
    ctx.drawImage(scan,0,0)
    ctx.restore()
    ctx.clip(balloon)
    ctx.drawImage(scan,0,0)
  }
  return {x:first ? 178 : 680,y:first ? 1386 : 1390,step,patch}
}

// The back of the sleigh spins sideways. Keep the wires and glass insulators in front.
function spillOver(scene,t) {
  const {ctx,scan} = scene
  crossGutter(scene,t,10,spill)
  const u = ramp(t,.12,.88)
  if (!u || u === 1) return
  const parts = cutouts['1905-12-24'][11]
  const swing = 1-u
  if (u >= .5) {
    const angle = .43*swing, s = 1-.21*Math.sin(Math.PI*u)
    const x = 733-525*swing+s*(160*Math.cos(angle)+95*Math.sin(angle))
    const y = 1798+17*swing-15*Math.sin(Math.PI*u)+s*(160*Math.sin(angle)-95*Math.cos(angle))
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(Math.atan2(1771-y,1090-x))
    ctx.scale(Math.hypot(1090-x,1771-y)/205,1)
    ctx.rotate(-.336)
    ctx.translate(-892,-1703)
    ctx.clip(new Path2D('M892 1700L1087 1768L1087 1774L892 1706Z'))
    ctx.drawImage(scan,0,0)
    ctx.restore()
  }
  ctx.save()
  ctx.translate(634-585*swing,1744+141*swing-94*Math.sin(Math.PI*u))
  ctx.rotate(1.7*swing)
  ctx.scale(u,u)
  ctx.translate(-634,-1744)
  ctx.clip(new Path2D(parts[1][1]))
  ctx.drawImage(scan,0,0)
  ctx.restore()
  ctx.clip(scene.poses.get(10).front)
  ctx.drawImage(scan,0,0)
}

function spill(scan,n) {
  const first = n === 10
  const path = new Path2D(first
    ? 'M17 1743L22 1723L56 1715L67 1736L116 1750Q95 1715 123 1712L122 1691L105 1689L125 1660L122 1640L130 1641L121 1612H145L138 1641L147 1646L155 1617L157 1642L168 1640L157 1612H189Q207 1628 153 1658Q130 1708 183 1725L199 1708L198 1681L210 1672L202 1661L207 1649L195 1612H207L209 1631L224 1613L222 1639L235 1631L234 1650L242 1650L247 1627L258 1623L255 1647L273 1619L278 1619L271 1657L280 1664L278 1634L292 1634L290 1668L302 1673L305 1646L310 1642L310 1676L329 1677L327 1642L332 1642L337 1672L346 1668L342 1638L349 1653L356 1632L355 1660L364 1653L359 1625L370 1621Q386 1667 334 1691L333 1713L343 1719L338 1736L357 1758L373 1758L367 1728L375 1730L365 1701L378 1698L385 1722Q401 1720 408 1697L434 1681L452 1661L461 1663L469 1690L486 1737L503 1716L498 1769L505 1801L496 1808L484 1791L464 1833L454 1819L435 1890L417 1892L425 1916L418 1940L401 1935L385 1896L308 1922L324 1967Q368 2030 403 1964L415 1984Q371 2034 294 1974L133 1998Q168 1971 144 1928L93 1889L69 1802L35 1794Z M160 1932Q209 1924 210 1956Q205 1985 157 1985Z M218 1929L226 1931L232 1971L211 1978Z M252 1930L269 1927Q291 1976 250 1975Z M297 1926L307 1963L284 1970L274 1926Z M331 1915L344 1871L374 1894Z M257 1649L232 1666L225 1695L241 1724L299 1758L296 1711L306 1718L292 1678L279 1666Z'
    : 'M527 1857L601 1815Q633 1797 686 1806L764 1805L779 1796L730 1786Q809 1801 796 1745Q784 1716 746 1731Q747 1748 722 1747L723 1728L704 1726L702 1720L690 1724L689 1731L669 1726L669 1690L711 1693Q714 1654 753 1635L817 1652L813 1636L829 1631L834 1618L845 1633L853 1627L859 1659L853 1681L896 1697L896 1711L830 1697L868 1732Q917 1772 886 1843L843 1861L807 1874L779 1872L773 1860L753 1872L735 1878L701 1901L660 1921L560 1904L554 1897L527 1916Z M852 1761Q896 1794 837 1842L808 1865Z M871 1744L892 1790L887 1757Z M885 1815L877 1838L854 1858Z')
  const front = first && new Path2D('M9 1626H59V1680L26 1693L26 1680H9Z M901 1613H957V1665H901Z M687 1920L699 1917V1891L713 1895L717 1915L725 1910L728 1884L740 1881L747 1903L752 1874L767 1872L771 1890L796 1881L798 1863L810 1860L815 1875L820 1856L829 1854L833 1867L840 1852L851 1853L854 1892L800 1906L789 1932H761L760 1921L697 1943L688 1940Z')
  const mask = new Path2D(path)
  if (first) mask.addPath(new Path2D('M54 1729H108V1610H512V1999H128V1905H96V1800H54Z'))
  else mask.addPath(new Path2D('M528 1615H735L774 1833H527Z M892 1701L1071 1764'))
  const patch = backing(mask,first ? [5,1611,510,398] : [527,1613,544,327],c => {
    // Stagger the source as well as the seams so the same ink flecks
    // don't form rows across the space vacated by the reindeer.
    for (let x=first ? 5 : 527;x<(first ? 515 : 1071);x+=37)
      for (let y=1610-x%39;y<2008;y+=41)
        c.drawImage(scan,first ? 65 : 1318, (first ? 1620 : 1617)+(x+3*y)%39,37,41,x,y,37,41)
    if (!first) {
      c.clip(new Path2D('M525 1916L709 1914V1945H525Z'))
      c.drawImage(scan,521,1920,153,30,524,1914,190,34)
    }
  })
  return {x:first ? 208 : 733,y:first ? 1815 : 1798,turn:-.43,lift:15,tuck:.3,exit:.21,path,patch,front}
}

// One of Icicle's snowshoes turns over the gutter and lands under
// Nemo's boot. Keep the other tracks and the toe of his boot above it.
function snowshoe(scan,n) {
  const first = n === 3
  const path = new Path2D(first
    ? 'M606 566L610 568L615 587 Q604 646 595 663 Q584 687 561 672 Q551 653 574 621 Q591 606 603 587Z'
    : 'M725 718 L813 685 L840 670 L916 646 Q927 650 903 662 Q875 676 836 687 L802 695 L759 712 L727 720 Z')
  const patch = backing(path,first ? [551,566,68,110] : [724,641,200,80],c => {
    c.drawImage(scan,0,0)
    if (first) {
      c.clip(new Path2D('M550 566H607L614 586V614L603 660L586 676H550Z'))
      for (let x=551;x<617;x+=18) c.drawImage(scan,536,566,18,110,x,566,18,110)
    } else {
      c.save()
      c.clip(new Path2D('M724 713L830 681L846 665L916 643L922 652L911 663L856 684L776 708L724 722Z'))
      for (let x=724;x<925;x+=57) c.drawImage(scan,930,617,57,48,x,643,57,79)
      c.restore()
      c.save()
      c.clip(new Path2D('M762 672L849 690L849 698L760 684Z'))
      c.drawImage(scan,726,670,45,12,756,674,94,22)
      c.restore()
      c.save()
      c.clip(new Path2D('M834 672L915 675V683L831 680Z'))
      c.drawImage(scan,875,675,65,8,831,672,86,11)
      c.restore()
      c.clip(new Path2D('M890 648L910 646L912 668L902 675H877L880 670L890 662Z'))
      c.drawImage(scan,598,657,28,23,878,646,38,30)
    }
  })
  const foreground = first && new Path2D('M826 658L841 651L846 661L841 675L829 683Z M881 634L912 634L912 647L889 652Z')
  return {x:first ? 583 : 830,y:first ? 636 : 680,lift:78,turn:-2.36,tuck:-.3,exit:.24,path,patch,foreground}
}

// Follow the trumpeters to the palace steps. Both drawings put the
// striped page in the same spot once the camera reaches the brass bell.
// Let the dragon nose into that shot before the guard answers it.
function procession({ctx,scan,frame,a,b,height},t) {
  const at = .61
  const x = 818, y = 448
  const drop = b.top+b.ph/2-(a.top+a.ph/2+y)
  const close = {...a,left:x,pw:a.left+a.pw-x,scale:Math.min(b.scale,height/(b.ph+2*drop))}
  if (t >= at) {
    const u = ramp(t,at,1)
    const offset = close.scale*(1-u)
    return frame({...b,scale:mix(close.scale,b.scale,u)},(b.pw-close.pw)*offset/2,drop*offset)
  }
  frame(between(a,close,ramp(t,0,at)))
  const u = ramp(t,.25,at)
  if (!u) return
  ctx.translate(x-465*(1-u),-y+62*(1-u))
  ctx.clip(new Path2D('M16 1043Q24 1094 59 1103Q48 1034 92 981Q65 1047 115 1099Q117 1048 167 1013Q126 1065 154 1112Q181 1063 161 1043Q199 1072 188 1126Q284 1090 255 1037Q301 1078 230 1136L245 1155L253 1195Q290 1217 305 1263L350 1262Q395 1225 404 1298L454 1337V1386Q483 1436 407 1459L279 1476L16 1403Z'))
  ctx.drawImage(scan,0,0)
}

// Follow the whale below the surface. The two poses are already
// separated for the movements on either side of the dive.
function dive({ctx,scan,poses,frame,a,b},t) {
  if (!t || t === 1) return frame(t ? b : a)
  if (!poses.has(7)) poses.set(7,stepOff(scan,7))
  if (!poses.has(8)) poses.set(8,castOff(scan,8))
  const u = ramp(t,.05,.95)
  const tile = between(a,b,u)
  frame(tile)
  ctx.translate(tile.left,tile.top)
  ctx.scale(tile.pw/a.pw,tile.ph/a.ph)
  const w = a.pw, h = a.ph
  const surface = h*(.99-1.13*ramp(t,.1,.9))
  for (const source of [a,b]) {
    if (source === b && surface >= 448) continue
    ctx.save()
    if (source === b) {
      ctx.beginPath()
      ctx.moveTo(0,surface)
      ctx.bezierCurveTo(w*.48,surface-89,w*.71,surface+87,w,surface-25)
      ctx.lineTo(w,h)
      ctx.lineTo(0,h)
      ctx.closePath()
      // Keep both the caption and the whale's warning whole as they enter.
      ctx.rect(0,447,w,h-447)
      if (surface < 385) ctx.roundRect(450,241,94,108,14)
      ctx.clip()
    }
    ctx.scale(w/source.pw,h/source.ph)
    ctx.translate(-source.left,-source.top)
    ctx.drawImage(scan,0,0)
    poses.get(source === a ? 7 : 8).patch(ctx)
    ctx.restore()
  }
  // The two balloons above water remain legible until the crest passes.
  if (surface > 4 && surface < 203) {
    ctx.save()
    const talk = new Path2D('M153 29Q153 9 165 9H337Q348 9 348 30V65L392 60L347 72Q345 83 329 83H166Q153 83 153 72Z')
    if (surface > 72) talk.addPath(new Path2D('M35 107Q34 92 51 92H90Q99 92 99 105L98 157L92 147H43Q35 147 35 135Z'))
    ctx.clip(talk)
    ctx.drawImage(scan,-a.left,-a.top)
    ctx.restore()
  }
  const wet = u > .47, pose = poses.get(wet ? 8 : 7)
  const wave = Math.sin(Math.PI*u)
  ctx.translate(mix(1384-a.left,(274-b.left)*w/b.pw,u),mix(1176-a.top,(1660-b.top)*h/b.ph,u)+41*wave)
  ctx.rotate((wet ? .31 : -.38)*wave)
  if (wet) ctx.scale(w/b.pw,h/b.ph)
  ctx.translate(wet ? -274 : -1384,wet ? -1660 : -1176)
  ctx.clip(pose.path)
  ctx.drawImage(scan,0,0)
}
