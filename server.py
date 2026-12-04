"""Local game and multilingual evidence comparison. No remote inference or API key."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse
import json
import mimetypes
import re
import threading
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
BUILD = ROOT / "dist"
PREMISES = {
    "photo": ("AS11-40-5878 est une photographie prise par Buzz Aldrin sur la Lune en juillet 1969 pendant Apollo 11. Elle montre une empreinte de botte dans le sol lunaire.",
              r"as11[\s-]*40[\s-]*5878|aldrin|apollo\s*(11|onze)"),
    "sequence": ("Après le premier pas de Neil Armstrong, Buzz Aldrin a fait sa propre empreinte sur la Lune pour étudier le sol. Il a photographié cette empreinte sur les vues AS11-40-5877 et AS11-40-5878.",
                 r"as11[\s-]*40[\s-]*587[78]|aldrin|apollo\s*(11|onze)"),
    "first": ("Pendant Apollo 11, Neil Armstrong est le premier humain à marcher sur la Lune. Buzz Aldrin le rejoint ensuite.",
              r"armstrong|aldrin|apollo\s*(11|onze)"),
    "cern": ("Le premier faisceau a circulé dans le Grand collisionneur de hadrons du CERN le 10 septembre 2008.",
             r"\bcern\b|\blhc\b|collisionneur"),
    "pluto": ("En 2006, l'Union astronomique internationale a classé Pluton parmi les planètes naines.",
              r"\bpluto[n]?\b"),
}
MODEL = None
MODEL_LOCK = threading.Lock()

def get_model():
    global MODEL
    with MODEL_LOCK:
        if MODEL is None:
            import numpy as np
            import onnxruntime as ort
            from tokenizers import Tokenizer
            opts = ort.SessionOptions()
            opts.intra_op_num_threads = 2
            opts.inter_op_num_threads = 1
            session = ort.InferenceSession(str(ROOT/"models/model.onnx"), sess_options=opts, providers=["CPUExecutionProvider"])
            tokenizer = Tokenizer.from_file(str(ROOT/"models/tokenizer.json"))
            tokenizer.enable_padding(pad_id=1, pad_token="<pad>")
            MODEL = np, tokenizer, session
    return MODEL

def compare(claims):
    np, tokenizer, session = get_model()
    pairs, metadata = [], []
    findings = [[] for _ in claims]
    for i, claim in enumerate(claims):
        # The fictional loan has no documentary chain of custody in this corpus.
        if re.search(r"m[\s-]?17|moulage|loan register|restauratrice|\b2046\b|\?|aurait|serait|peut-être", claim, re.I):
            continue
        for key, (premise, scope) in PREMISES.items():
            if re.search(scope, claim, re.I):
                pairs.append((premise, claim))
                metadata.append((i,key))
    if pairs:
        enc = tokenizer.encode_batch(pairs)
        if any(len(e.ids) > 500 for e in enc):
            raise ValueError("Divisez les longues phrases avant l’analyse.")
        feeds={"input_ids":np.array([e.ids for e in enc],dtype=np.int64),"attention_mask":np.array([e.attention_mask for e in enc],dtype=np.int64)}
        if any(inp.name=="token_type_ids" for inp in session.get_inputs()):
            feeds["token_type_ids"]=np.array([e.type_ids for e in enc],dtype=np.int64)
        scores=session.run(None,feeds)[0]
        for (i,key),vector in zip(metadata,scores):
            probs=np.exp(vector-vector.max());probs/=probs.sum()
            findings[i].append((key,float(probs[0]),float(probs[2])))
    output=[]
    for matches in findings:
        if not matches:
            output.append({"state":"open","ref":None});continue
        yes=max(matches,key=lambda r:r[1]);no=max(matches,key=lambda r:r[2])
        if yes[1]>=.60 and no[2]<.40:
            output.append({"state":"yes","ref":yes[0]})
        elif no[2]>=.58 and yes[1]<.40:
            output.append({"state":"no","ref":no[0]})
        else:
            output.append({"state":"open","ref":max(matches,key=lambda r:max(r[1:]))[0]})
    return output

class Handler(BaseHTTPRequestHandler):
    def reply(self,code,data,kind):
        self.send_response(code);self.send_header("Content-Type",kind);self.send_header("Content-Length",str(len(data)));self.send_header("X-Content-Type-Options","nosniff");self.end_headers();self.wfile.write(data)
    def do_GET(self):
        name=urlsplit(self.path).path.lstrip("/") or "index.html"
        p = (BUILD / name).resolve()
        if not p.is_relative_to(BUILD) or not p.is_file():
            return self.send_error(404, "Fichier introuvable")
        data = p.read_bytes()
        if name == "index.html" and (ROOT / "models/model.onnx").is_file():
            data = data.replace(b"</head>", b'<meta name="chronos-evidence" content="./api/evidence"></head>')
        self.reply(200, data, mimetypes.guess_type(name)[0] or "application/octet-stream")
    def do_POST(self):
        if self.path!="/api/evidence":return self.send_error(404)
        if not (ROOT / "models/model.onnx").is_file():
            return self.send_error(503, "Modele facultatif indisponible")
        origin=self.headers.get("Origin")
        if origin and urlsplit(origin).netloc!=self.headers.get("Host"):return self.send_error(403)
        try:
            length=int(self.headers.get("Content-Length","0"))
            if not 0<length<=32000:raise ValueError()
            claims=json.loads(self.rfile.read(length))["claims"]
            if not isinstance(claims,list) or not 1<=len(claims)<=16 or any(not isinstance(c,str) or not 0<len(c)<=1200 for c in claims):raise ValueError()
            findings=compare(claims)
        except (ValueError,TypeError,KeyError):
            return self.send_error(400,"Invalid claims")
        except (ImportError,OSError,RuntimeError) as error:
            print("Inference unavailable:",type(error).__name__,flush=True)
            return self.send_error(503,"Local inference unavailable")
        self.reply(200,json.dumps(findings).encode(),"application/json")

if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--port",type=int,default=8765);args=parser.parse_args()
    print(f"CHRONOS — Le Musée de l’Humanité  http://127.0.0.1:{args.port}/",flush=True)
    ThreadingHTTPServer(("127.0.0.1",args.port),Handler).serve_forever()
