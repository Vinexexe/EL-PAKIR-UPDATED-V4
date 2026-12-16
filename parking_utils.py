import base64
import traceback
from pathlib import Path
from threading import Lock

import cv2
import numpy as np
import streamlit as st
from streamlit.components.v1 import declare_component
from ultralytics import YOLO

ROOT = Path(__file__).resolve().parent
dashboard = declare_component("parkir_dashboard", path=str(ROOT / "editor"))


@st.cache_resource
def load_model():
    return YOLO(str(ROOT / "modelAI.pt"), task="segment"), Lock()


def detect(data):
    raw = base64.b64decode(data["image"], validate=True)
    if len(raw) > 12000000:
        raise ValueError("Input terlalu besar")
    image = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if image is None or max(image.shape[:2]) > 1600:
        raise ValueError("Gambar tidak valid")
    model, lock = load_model()
    conf, iou = float(data.get("conf", .35)), float(data.get("iou", .50))
    if not (.01 <= conf <= 1 and 0 <= iou <= 1):
        raise ValueError("Ambang tidak valid")
    with lock:
        result = model.predict(image, imgsz=1280, max_det=300, conf=conf, iou=iou, agnostic_nms=True,
                               device="cpu", verbose=False)[0]
    boxes, states = [], []
    for box in result.boxes:
        l, t, r, b = box.xyxyn[0].tolist()
        boxes.append([[l,t], [r,t], [r,b], [l,b]])
        states.append(int(result.names[int(box.cls.item())] == "occupied"))
    masks = [p.tolist() for p in result.masks.xyn] if result.masks is not None else []
    return dict(boxes=boxes, states=states, scores=result.boxes.conf.tolist(), masks=masks)


def run():
    st.markdown("<style>.stApp{background:#080909}.block-container{padding:3rem 0 0}</style>", unsafe_allow_html=True)
    reply = st.session_state.get("reply")
    request = dashboard(reply=reply, key="dashboard")
    if request and (not reply or request["token"] != reply["token"]):
        try:
            result = detect(request)
        except Exception:
            traceback.print_exc()
            result = None
        st.session_state.reply = dict(token=request["token"], result=result)
        st.rerun()
