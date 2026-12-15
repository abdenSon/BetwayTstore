import pathlib
p = pathlib.Path("public/index.html")
t = p.read_text()
t = t.replace("LiveScore Live Matches Now", "Live Matches Now")
t = t.replace("<h2>LiveScore</h2>", "")
t = t.replace("</style>", ".tab-btn.active{background:#00A651 !important;color:white !important;} </style>")
p.write_text(t)
print("DONE")

