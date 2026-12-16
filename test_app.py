import base64
import cv2
import numpy as np
from streamlit.testing.v1 import AppTest
from parking_utils import detect

app = AppTest.from_file('parking_slot.py').run(timeout=45)
assert not app.exception
jpg = cv2.imencode('.jpg', np.zeros((360,640,3),np.uint8))[1]
assert detect(dict(image=base64.b64encode(jpg).decode())) == dict(boxes=[],states=[],scores=[],masks=[])
print('OK')
