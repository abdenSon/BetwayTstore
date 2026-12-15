import pathlib
p = pathlib.Path("public/index.html")
t = p.read_text()
t = t.replace("LiveScore - Live Matches Now", "Live Matches Now")
t = t.replace("LiveScore - Live Matches", "Live Matches")
t = t.replace("</style>", ".tab.active{background:#00A651 !important;color:white !important;border-color:#00A651 !important;} </style>")
t = t.replace("</body>", "<script>document.querySelectorAll('.tab').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('.tab').forEach(function(x){x.classList.remove('active')});b.classList.add('active')})})</script></body>")
p.write_text(t)
print("DONE2")
