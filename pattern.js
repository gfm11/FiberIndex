document.addEventListener('DOMContentLoaded', () => {
  const rows = [];
  const paragraphs = document.querySelectorAll('p');

  paragraphs.forEach((paragraph) => {
    const stitchDetails = paragraph.querySelector('span[value]');
    const label = paragraph.textContent.match(/Row\s+(\d+)(?:\s*-\s*(\d+))?:/i);

    if (!stitchDetails || !label) {
      return;
    }

    const firstRow = Number(label[1]);
    const lastRow = label[2] ? Number(label[2]) : firstRow;
    const stitchCount = Number(stitchDetails.getAttribute('value'));

    if (
      !Number.isInteger(firstRow) ||
      !Number.isInteger(lastRow) ||
      lastRow < firstRow ||
      !Number.isInteger(stitchCount) ||
      stitchCount < 1
    ) {
      throw new Error(`Invalid row or stitch count: ${paragraph.textContent.trim()}`);
    }

    for (let rowNumber = firstRow; rowNumber <= lastRow; rowNumber += 1) {
      rows.push({
        number: rowNumber,
        stitchCount,
        paragraph
      });
    }
  });

  if (rows.length === 0) {
    throw new Error('No pattern rows with stitch counts were found.');
  }

  const progress = document.createElement('span');
  progress.className = 'row-stitch-count';
  progress.setAttribute('role', 'status');
  progress.setAttribute('aria-live', 'polite');

  let rowIndex = 0;
  let stitchNumber = 0;
  let complete = false;
  let rowShortcutHeld = false;

  function render() {
    const row = rows[rowIndex];
    paragraphs.forEach((paragraph) => {
      paragraph.classList.remove('pattern-current-row');
      paragraph.removeAttribute('aria-current');
    });
    row.paragraph.classList.add('pattern-current-row');
    row.paragraph.setAttribute('aria-current', 'step');
    row.paragraph.append(progress);

    if (complete) {
      progress.textContent = ' ';
      return;
    }

    progress.textContent = `- stitch ${stitchNumber} of ${row.stitchCount}`;
  }

  function advance() {
    if (stitchNumber < rows[rowIndex].stitchCount) {
      stitchNumber += 1;
    } else if (rowIndex < rows.length - 1) {
      rowIndex += 1;
      stitchNumber = 1;
    } else {
      complete = true;
    }

    render();
  }

  function setBack() {
    if (stitchNumber > 1) {
      stitchNumber -= 1;
    } else if (rowIndex > 0) {
      rowIndex -= 1;
      stitchNumber = rows[rowIndex].stitchCount;
    }
    render();
  }

  function advanceRow() {
    if (rowIndex < rows.length - 1) {
      rowIndex += 1;
      stitchNumber = 0;
      complete = false;
    }
    render();
  }

  function setBackRow() {
    if (rowIndex > 0) {
      if (stitchNumber === 0) {
        rowIndex -= 1;
        stitchNumber = 0;
        complete = false;
      }else {
        stitchNumber = 0;
        complete = false;
      }
      
    }
    render();
  }

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.matches('input, textarea, select'))
    ) {
      return;
    }

    if (event.code === 'KeyR') {
      rowShortcutHeld = true;
      return;
    }

    const isForwardKey =
      event.code === 'Space' ||
      event.code === 'ArrowRight' ||
      event.code === 'ArrowDown';
    const isBackKey =
      event.key.toLowerCase() === 'u' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowUp';

    if (!isForwardKey && !isBackKey) {
      return;
    }

    event.preventDefault();
    if (!event.repeat) {
      if (rowShortcutHeld && event.code === 'ArrowRight') {
        advanceRow();
      } else if (rowShortcutHeld && event.code === 'ArrowLeft') {
        setBackRow();
      } else if (isForwardKey) {
        advance();
      } else {
        setBack();
      }
    }
  });

  document.addEventListener('keyup', (event) => {
    if (event.code === 'KeyR') {
      rowShortcutHeld = false;
    }
  });

  window.addEventListener('blur', () => {
    rowShortcutHeld = false;
  });

    // -----------------------------
  // VOICE COMMAND CONTROLS
  // -----------------------------

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  const voiceButton = document.createElement('button');
  voiceButton.textContent = 'Start Voice Control';
  voiceButton.type = 'button';

  const voiceStatus = document.createElement('p');
  voiceStatus.textContent = 'Voice control is off.';
  voiceStatus.setAttribute('role', 'status');
  voiceStatus.setAttribute('aria-live', 'polite');

  document.body.prepend(voiceStatus);
  document.body.prepend(voiceButton);

  if (!SpeechRecognition) {
    voiceButton.disabled = true;
    voiceStatus.textContent =
      'Speech recognition is not supported in this browser.';
  } else {
    const recognition = new SpeechRecognition();

    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    let listening = false;
    let restarting = false;

    voiceButton.addEventListener('click', () => {
      if (listening) {
        listening = false;
        recognition.stop();
        voiceButton.textContent = 'Start Voice Control';
        voiceStatus.textContent = 'Voice control is off.';
      } else {
        listening = true;

        try {
          recognition.start();
          voiceButton.textContent = 'Stop Listening';
          voiceStatus.textContent = 'Listening...';
        } catch (error) {
          voiceStatus.textContent = 'Could not start microphone.';
          console.error(error);
        }
      }
    });

    recognition.onresult = async (event) => {
      const result = event.results[event.results.length - 1];
      if (!result.isFinal) return;

      const transcript = result[0].transcript.trim();

      voiceStatus.textContent = `Heard: "${transcript}"`;

      try {
        const response = await fetch(
          'http://localhost:3000/classify',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ transcript })
          }
        );

        if (!response.ok) {
          throw new Error(`Server returned ${response.status}`);
        }

        const data = await response.json();

        switch (data.command) {
          case 'NEXT_STITCH':
            advance();
            voiceStatus.textContent = 'Moved to the next stitch.';
            break;

          case 'PREVIOUS_STITCH':
            setBack();
            voiceStatus.textContent = 'Moved back one stitch.';
            break;

          case 'NEXT_ROW':
            advanceRow();
            voiceStatus.textContent = 'Moved to the next row.';
            break;

          case 'PREVIOUS_ROW':
            setBackRow();
            voiceStatus.textContent = 'Moved to the previous row.';
            break;

          default:
            voiceStatus.textContent =
              `Didn't recognize: "${transcript}"`;
        }

      } catch (error) {
        console.error('Voice command error:', error);
        voiceStatus.textContent =
          'Could not connect to the AI server.';
      }
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      voiceStatus.textContent =
        `Microphone error: ${event.error}`;
    };

    recognition.onend = () => {
      if (listening && !restarting) {
        restarting = true;

        setTimeout(() => {
          restarting = false;

          if (listening) {
            try {
              recognition.start();
            } catch (error) {
              console.error('Could not restart microphone:', error);
            }
          }
        }, 300);
      } else {
        voiceButton.textContent = 'Start Voice Control';
      }
    };
  }

  const arduinoButton = document.createElement('button');
  arduinoButton.textContent = 'Connect Crochet Hook';
  arduinoButton.type = 'button';

  const arduinoStatus = document.createElement('p');
  arduinoStatus.textContent = 'Crochet hook is disconnected.';
  arduinoStatus.setAttribute('role', 'status');
  arduinoStatus.setAttribute('aria-live', 'polite');

  document.body.prepend(arduinoStatus);
  document.body.prepend(arduinoButton);

  let serialPort = null;
  let serialReader = null;

  if (!('serial' in navigator)) {
    arduinoButton.disabled = true;
    arduinoStatus.textContent =
      'Web Serial is not supported. Try Chrome or Edge.';
  } else {
    arduinoButton.addEventListener('click', connectArduino);
  }

  async function connectArduino() {
    // Clicking again disconnects the Arduino.
    if (serialPort) {
      if (serialReader) {
        await serialReader.cancel();
      }
      return;
    }

    try {
      arduinoStatus.textContent = 'Select your Arduino...';

      serialPort = await navigator.serial.requestPort();
      await serialPort.open({ baudRate: 115200 });

      serialReader = serialPort.readable.getReader();

      arduinoButton.textContent = 'Disconnect Crochet Hook';
      arduinoStatus.textContent = 'Crochet hook connected!';

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await serialReader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          if (line.trim() === 'STITCH') {
            console.log('Arduino detected a stitch!');

            // Use your existing pattern-tracking function.
            advance();

            arduinoStatus.textContent = 'Stitch detected!';
          }
        }
      }
    } catch (error) {
      console.error('Arduino connection error:', error);
      arduinoStatus.textContent = 'Arduino connection failed.';
    } finally {
      if (serialReader) {
        serialReader.releaseLock();
        serialReader = null;
      }

      if (serialPort) {
        try {
          await serialPort.close();
        } catch (error) {
          console.error('Error closing Arduino port:', error);
        }
        serialPort = null;
      }

      arduinoButton.textContent = 'Connect Crochet Hook';

      if (arduinoStatus.textContent !== 'Arduino connection failed.') {
        arduinoStatus.textContent = 'Crochet hook disconnected.';
      }
    }
  }

  render();
});
