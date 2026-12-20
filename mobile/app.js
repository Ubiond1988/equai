(() => {
  const braille = {
    a:"⠁",b:"⠃",c:"⠉",d:"⠙",e:"⠑",f:"⠋",g:"⠛",h:"⠓",i:"⠊",j:"⠚",
    k:"⠅",l:"⠇",m:"⠍",n:"⠝",o:"⠕",p:"⠏",q:"⠟",r:"⠗",s:"⠎",t:"⠞",
    u:"⠥",v:"⠧",w:"⠺",x:"⠭",y:"⠽",z:"⠵",
    ",":"⠂",";":"⠆",":":"⠒",".":"⠲","?":"⠦","!":"⠖","-":"⠤","'":"⠄"
  };
  const digit = { "1":"⠁","2":"⠃","3":"⠉","4":"⠙","5":"⠑","6":"⠋","7":"⠛","8":"⠓","9":"⠊","0":"⠚" };
  const input = document.getElementById("brailleInput");
  const output = document.getElementById("brailleOutput");
  const note = document.getElementById("brailleNote");
  const status = document.getElementById("hapticStatus");

  function toBraille(value) {
    let result = "", unsupported = [];
    for (const char of value) {
      const lower = char.toLowerCase();
      if (char === " ") result += " ";
      else if (digit[char]) result += "⠼" + digit[char];
      else if (braille[lower]) result += (char !== lower ? "⠠" : "") + braille[lower];
      else { result += "�"; unsupported.push(char); }
    }
    note.textContent = unsupported.length
      ? "Caratteri non supportati segnalati con �: " + [...new Set(unsupported)].join(" ") + ". Demo base, non trascrizione italiana certificata."
      : "Anteprima dimostrativa: alfabeto latino base, non trascrizione italiana certificata. Per uso reale serve un motore Braille italiano validato.";
    return result;
  }

  document.getElementById("convert").addEventListener("click", () => {
    output.textContent = toBraille(input.value);
  });

  document.getElementById("textSize").addEventListener("click", (event) => {
    const current = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const next = current >= 22 ? 16 : current + 2;
    document.documentElement.style.fontSize = next + "px";
    event.currentTarget.setAttribute("aria-label", next >= 22 ? "Ripristina dimensione del testo" : "Aumenta dimensione del testo");
  });

  function vibrate(pattern) {
    if (!("vibrate" in navigator)) {
      status.textContent = "Questo browser o dispositivo non espone la funzione di vibrazione. Nessun segnale è stato inviato.";
      return;
    }
    const ok = navigator.vibrate(pattern);
    status.textContent = ok
      ? "Richiesta di vibrazione inviata. La risposta effettiva dipende dal dispositivo e dalle impostazioni."
      : "Il dispositivo non ha accettato la richiesta di vibrazione.";
  }
  document.getElementById("shortVibe").addEventListener("click", () => vibrate(100));
  document.getElementById("rhythmVibe").addEventListener("click", () => vibrate([100,80,100,80,250]));
  document.getElementById("stopVibe").addEventListener("click", () => {
    if ("vibrate" in navigator) navigator.vibrate(0);
    status.textContent = "Richiesta di arresto inviata.";
  });

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }
})();