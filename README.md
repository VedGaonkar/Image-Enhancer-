# RESOLVE

RESOLVE makes small images larger using AI on your own computer. Use it for photos, drawings, or screenshots. You can compare the original and the enlarged image before saving.

## Set it up once

1. Install [Python 3.11](https://www.python.org/downloads/) and [Node.js 22](https://nodejs.org/en/download). These run the app.
2. On this GitHub page, click **Code** → **Download ZIP**. Unzip the file.
3. Open the folder that contains `README.md` and `start-resolve.ps1`. Follow the instructions for your computer below.

<details>
<summary><strong>Windows</strong></summary>

In the folder's address bar, type `powershell` and press Enter. Run these lines one at a time. The downloads may take a few minutes.

```powershell
py -3.11 -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm.cmd --prefix frontend ci
.\start-resolve.ps1
```

</details>

<details>
<summary><strong>macOS or Linux</strong></summary>

Open Terminal, type `cd ` (including the space), drag the project folder into Terminal, and press Enter. Run these lines one at a time. The downloads may take a few minutes.

```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
bash start-resolve.sh
```

</details>

Keep the terminal open while you use RESOLVE. Once the app starts, open [Studio on your computer](http://127.0.0.1:5173/studio).

## Try it with one image

1. Drop a JPG, PNG, or WebP file into **Studio**.
2. Choose **2×** to double its width and height. For example, a 500 × 500 image becomes 1000 × 1000.
3. Click **Enhance Image**. The first run may take longer while RESOLVE downloads the AI model.
4. Drag the comparison slider to see what changed. Choose **Export** to save your image.

Have several images? Open **Batch** to process them together and download the results in one ZIP file.

## Open it again

Open a terminal in the same folder and run the command for your computer.

| Computer | Command |
| --- | --- |
| Windows (PowerShell) | `.\start-resolve.ps1` |
| macOS or Linux | `bash start-resolve.sh` |

Then open [Studio](http://127.0.0.1:5173/studio). When you're finished, press **Ctrl+C** in the terminal to stop the app.
