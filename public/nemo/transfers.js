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
      c.transform(1,.044,0,1,748,1061)
      c.drawImage(scan,804,1058,22,20,0,0,110,20)
      c.restore()
      c.drawImage(scan,680,907,12,67,735,904,99,73)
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
