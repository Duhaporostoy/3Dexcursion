from pathlib import Path
import json
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
import uvicorn

ROOT = Path(__file__).resolve().parent
app = FastAPI(title="Виртуальная экскурсия по МИИГАиК")

@app.get("/api/locations")
def locations():
    return json.loads((ROOT / "locations.json").read_text(encoding="utf-8-sig"))

app.mount("/", StaticFiles(directory=ROOT / "public", html=True), name="public")

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8080)
