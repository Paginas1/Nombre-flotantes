// --- ESTADO GLOBAL Y CARGA SEGURA ---
let signaturesData = [];
try { signaturesData = JSON.parse(localStorage.getItem('signatures')) || []; } catch(e){ signaturesData = []; }

let currentBg = localStorage.getItem('appBackground') || 'bg-ocean';
let activeSignatureId = null; 
let isGlobalMuted = false; 
const tank = document.getElementById('tank');
const uiContainer = document.getElementById('ui-container');

// Límite Anti-Caos en pantalla
const MAX_ON_SCREEN = 20; 
let currentlyRenderedIds = [];

function saveData() {
    try { localStorage.setItem('signatures', JSON.stringify(signaturesData)); } 
    catch(e) { alert("Memoria del navegador llena. Exporta tus firmas en el Admin y borra las antiguas."); }
}

// --- PANTALLA DE BIENVENIDA ---
document.getElementById('btnEnterApp').addEventListener('click', () => {
    const welcome = document.getElementById('welcomeScreen');
    welcome.style.opacity = '0'; 
    setTimeout(() => { welcome.style.display = 'none'; }, 800);
    // Truco para habilitar Audio Context
    const dummy = new Audio(""); dummy.play().catch(e=>{});
});

// --- SONIDO (MOTOR MEJORADO) ---
document.getElementById('btnGlobalMute').addEventListener('click', (e) => {
    isGlobalMuted = !isGlobalMuted;
    e.target.textContent = isGlobalMuted ? '🔇 Mutado' : '🔊 Activado';
    e.target.className = isGlobalMuted ? 'global-mute-btn action-btn close-modal' : 'global-mute-btn action-btn warning-btn';
});

function playSound(url) {
    if (isGlobalMuted || !url) return;
    const audio = new Audio(url); // Crea un nodo nuevo, permite sonidos simultáneos sin cortarse
    audio.play().catch(e => console.log('Bloqueado por navegador', e));
}

document.getElementById('btnPreviewSound').addEventListener('click', () => {
    const url = document.getElementById('selectSound').value;
    if(!url) return alert("Selecciona un sonido");
    if(isGlobalMuted) return alert("Quita el mute global para escuchar.");
    playSound(url);
});

// --- SISTEMA ANTI-CAOS (CARRUSEL DINÁMICO) ---
function init() {
    applyBackground(currentBg);
    initCanvas(); 
    
    // Solo mostrar un máximo inicial
    const initialLoad = signaturesData.slice(-MAX_ON_SCREEN);
    initialLoad.forEach(sig => spawnNameDOM(sig));

    // Bucle Anti-Caos: Si hay muchas firmas, rota las que se ven en pantalla
    setInterval(manageScreenClutter, 4000);

    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', closeModals);
    });
}

function manageScreenClutter() {
    if (signaturesData.length <= MAX_ON_SCREEN) return; // Si hay pocas, no hacemos nada

    // 1. Desvanecer y borrar una firma aleatoria de la pantalla
    const domNodes = Array.from(tank.children);
    if (domNodes.length >= MAX_ON_SCREEN) {
        const nodeToRemove = domNodes[Math.floor(Math.random() * domNodes.length)];
        nodeToRemove.style.opacity = '0'; // Efecto desvanecer
        setTimeout(() => {
            if (nodeToRemove.parentNode) {
                const idToRemove = nodeToRemove.id.replace('sig-', '');
                currentlyRenderedIds = currentlyRenderedIds.filter(id => id !== idToRemove);
                nodeToRemove.remove();
            }
        }, 1500);
    }

    // 2. Traer una firma aleatoria que no esté en pantalla
    const availableSigs = signaturesData.filter(sig => !currentlyRenderedIds.includes(sig.id));
    if (availableSigs.length > 0) {
        const sigToAdd = availableSigs[Math.floor(Math.random() * availableSigs.length)];
        spawnNameDOM(sigToAdd, true); // true = entra desvanecida
    }
}

// --- ANIMACIÓN EN LIENZO ---
function spawnNameDOM(sig, fadeIn = false) {
    if (currentlyRenderedIds.includes(sig.id)) return;
    currentlyRenderedIds.push(sig.id);

    const el = document.createElement('div');
    el.classList.add('floating-name');
    el.id = `sig-${sig.id}`; 
    if(fadeIn) el.style.opacity = '0'; // Entra invisible
    
    const textEl = document.createElement('span');
    textEl.classList.add('name-text');
    textEl.textContent = sig.word;
    
    const letterCount = sig.word.length;
    let baseSize = Math.floor(Math.random() * 20) + 35;
    if(letterCount > 10) baseSize -= 10; 
    textEl.style.fontSize = `${baseSize}px`;

    // Aplicar estilos Premium
    if (sig.colorType === 'rgb') textEl.classList.add('rgb-effect');
    else if (sig.colorType === 'neon') textEl.classList.add('neon-effect');
    else if (sig.colorType === 'gold') textEl.classList.add('gold-effect');
    else if (sig.colorType === 'glitch') textEl.classList.add('glitch-effect');
    else textEl.style.textShadow = `0 0 5px #fff, 0 0 15px ${sig.colorValue}, 0 0 30px ${sig.colorValue}`;

    el.appendChild(textEl);
    tank.appendChild(el);

    if(fadeIn) { setTimeout(() => el.style.opacity = '1', 100); }

    let x = Math.random() * (window.innerWidth - 100);
    let y = Math.random() * (window.innerHeight - 100);
    let dx = (Math.random() - 0.5) * 2; 
    let dy = (Math.random() - 0.5) * 2;
    let rotation = Math.random() * 360; 
    let dRotation = (Math.random() - 0.5); 

    function animate() {
        if(!document.getElementById(`sig-${sig.id}`)) return; 
        const rect = el.getBoundingClientRect();
        
        if (x + rect.width >= window.innerWidth || x <= 0) dx = -dx;
        if (y + rect.height >= window.innerHeight || y <= 0) dy = -dy;

        x += dx; y += dy; rotation += dRotation;
        el.style.transform = `translate(${x}px, ${y}px) rotate(${rotation}deg)`;
        requestAnimationFrame(animate);
    }
    animate();

    textEl.addEventListener('click', () => openInteraction(sig.id));
}

// --- LÓGICA DE DIBUJO ---
const canvas = document.getElementById('drawCanvas');
const ctx = canvas.getContext('2d');
let isDrawing = false, canvasHasDrawing = false; 

function initCanvas() {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 3;
    const start = (e) => { isDrawing = true; const pos = getPos(e); ctx.beginPath(); ctx.moveTo(pos.x, pos.y); canvasHasDrawing = true; };
    const end = () => { isDrawing = false; };
    const move = (e) => { if(!isDrawing) return; const pos = getPos(e); ctx.strokeStyle = document.getElementById('drawColor').value; ctx.lineTo(pos.x, pos.y); ctx.stroke(); };
    const getPos = (e) => { const rect = canvas.getBoundingClientRect(); const evt = e.touches ? e.touches[0] : e; return { x: evt.clientX - rect.left, y: evt.clientY - rect.top }; };
    
    canvas.addEventListener('mousedown', start); canvas.addEventListener('mouseup', end); canvas.addEventListener('mousemove', move); canvas.addEventListener('mouseout', end);
    canvas.addEventListener('touchstart', (e)=>{e.preventDefault(); start(e);}, {passive:false}); canvas.addEventListener('touchend', end); canvas.addEventListener('touchmove', (e)=>{e.preventDefault(); move(e);}, {passive:false});
}
document.getElementById('btnClearCanvas').addEventListener('click', () => { ctx.fillStyle="#ffffff"; ctx.fillRect(0,0,canvas.width,canvas.height); canvasHasDrawing=false; });

// --- CREACIÓN Y SEGURIDAD (ANTI-SPAM) ---
const selectColorType = document.getElementById('selectColorType');
const inputPremiumPwd = document.getElementById('inputPremiumPwd');

selectColorType.addEventListener('change', (e) => {
    if (e.target.value === 'solid') {
        document.getElementById('solidColorDiv').classList.remove('hidden');
        inputPremiumPwd.classList.add('hidden');
    } else {
        document.getElementById('solidColorDiv').classList.add('hidden');
        inputPremiumPwd.classList.remove('hidden');
    }
});

function closeModals() {
    document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
    activeSignatureId = null;
}

document.getElementById('btnOpenAdd').addEventListener('click', () => {
    // Comprobar Anti-Spam (Tiempo de enfriamiento de 2 minutos)
    const lastCreated = localStorage.getItem('lastSigTime');
    const warning = document.getElementById('cooldownWarning');
    if (lastCreated && Date.now() - parseInt(lastCreated) < 120000) {
        warning.style.display = 'block';
        document.getElementById('btnSubmitSignature').disabled = true;
        document.getElementById('btnSubmitSignature').style.opacity = '0.5';
    } else {
        warning.style.display = 'none';
        document.getElementById('btnSubmitSignature').disabled = false;
        document.getElementById('btnSubmitSignature').style.opacity = '1';
    }

    document.getElementById('modalAdd').classList.remove('hidden');
    inputPremiumPwd.value = ''; document.getElementById('btnClearCanvas').click(); 
});

document.getElementById('btnSubmitSignature').addEventListener('click', () => {
    const word = document.getElementById('inputWord').value.trim();
    const author = document.getElementById('inputAuthor').value.trim() || 'Anónimo';
    const cType = selectColorType.value;
    const soundUrl = document.getElementById('selectSound').value;

    if (cType !== 'solid' && inputPremiumPwd.value !== 'jean') return alert('Contraseña Premium incorrecta.');
    if (!word || word.length > 15) return alert('Nombre inválido o muy largo (Máx 15 letras).');

    // Registrar creación para Anti-Spam
    localStorage.setItem('lastSigTime', Date.now().toString());

    let drawingData = canvasHasDrawing ? canvas.toDataURL('image/png') : null;

    const newSig = {
        id: Date.now().toString(), word: word, author: author, date: new Date().toLocaleDateString(),
        colorType: cType, colorValue: document.getElementById('inputColor').value, 
        soundUrl: soundUrl, drawingData: drawingData, likes: 0, dislikes: 0, comments: []
    };
    
    signaturesData.push(newSig); saveData();
    
    // Forzar renderizado si hay espacio, sino la rotación lo traerá
    if (tank.children.length < MAX_ON_SCREEN) spawnNameDOM(newSig, true);
    
    document.getElementById('inputWord').value = ''; document.getElementById('inputAuthor').value = '';
    closeModals();
});

// --- INTERACCIÓN Y VOTOS ÚNICOS ---
function openInteraction(id) {
    activeSignatureId = id;
    const sig = signaturesData.find(s => s.id === id);
    if(!sig) return;

    document.getElementById('interactName').textContent = sig.word;
    document.getElementById('interactAuthor').textContent = `Creador: ${sig.author}`;
    document.getElementById('interactDate').textContent = sig.date;
    document.getElementById('likeCount').textContent = sig.likes;
    document.getElementById('dislikeCount').textContent = sig.dislikes;
    
    const dCont = document.getElementById('interactDrawingContainer');
    if (sig.drawingData) { document.getElementById('interactDrawing').src = sig.drawingData; dCont.classList.remove('hidden'); } 
    else { dCont.classList.add('hidden'); }

    // Reproducir sonido dinámico
    if (sig.soundUrl) playSound(sig.soundUrl);

    // Revisar si ya votó para deshabilitar visualmente
    const hasVoted = localStorage.getItem(`voted_${sig.id}`);
    document.getElementById('btnLike').style.opacity = hasVoted ? '0.5' : '1';
    document.getElementById('btnDislike').style.opacity = hasVoted ? '0.5' : '1';

    renderComments(sig);
    document.getElementById('modalInteract').classList.remove('hidden');
}

function handleVote(type) {
    const sig = signaturesData.find(s => s.id === activeSignatureId);
    if(localStorage.getItem(`voted_${sig.id}`)) return alert("Solo puedes dar un voto por firma.");
    
    if(type === 'like') sig.likes++; else sig.dislikes++;
    localStorage.setItem(`voted_${sig.id}`, 'true');
    saveData();
    
    document.getElementById('likeCount').textContent = sig.likes;
    document.getElementById('dislikeCount').textContent = sig.dislikes;
    document.getElementById('btnLike').style.opacity = '0.5';
    document.getElementById('btnDislike').style.opacity = '0.5';
}
document.getElementById('btnLike').addEventListener('click', () => handleVote('like'));
document.getElementById('btnDislike').addEventListener('click', () => handleVote('dislike'));

document.getElementById('btnSubmitComment').addEventListener('click', () => {
    const input = document.getElementById('inputComment');
    if(input.value.trim()) {
        const sig = signaturesData.find(s => s.id === activeSignatureId);
        sig.comments.push(input.value.trim()); saveData();
        renderComments(sig); input.value = '';
    }
});
function renderComments(sig) {
    const list = document.getElementById('commentsList'); list.innerHTML = '';
    sig.comments.forEach(c => { const li = document.createElement('li'); li.textContent = `💬 ${c}`; list.appendChild(li); });
}

// --- ADMIN Y BACKUPS DE SEGURIDAD ---
document.getElementById('btnOpenAdmin').addEventListener('click', () => { document.getElementById('modalAdminLogin').classList.remove('hidden'); document.getElementById('inputAdminPwd').value = ''; });
document.getElementById('btnLoginAdmin').addEventListener('click', () => {
    if (document.getElementById('inputAdminPwd').value === '@A12345678') { closeModals(); openAdminPanel(); } 
    else { alert('Clave incorrecta'); }
});

function openAdminPanel() {
    const list = document.getElementById('adminSignatureList'); list.innerHTML = '';
    signaturesData.forEach(sig => {
        const li = document.createElement('li'); li.innerHTML = `<span><strong>${sig.word}</strong></span>`;
        const delBtn = document.createElement('button'); delBtn.textContent = 'X'; delBtn.className = 'action-btn warning-btn small-btn';
        delBtn.onclick = () => {
            signaturesData = signaturesData.filter(s => s.id !== sig.id); saveData();
            const el = document.getElementById(`sig-${sig.id}`); if(el) el.remove();
            openAdminPanel();
        };
        li.appendChild(delBtn); list.appendChild(li);
    });
    document.getElementById('modalAdminPanel').classList.remove('hidden');
}

document.getElementById('btnChangeBg').addEventListener('click', () => {
    const bg = document.getElementById('bgSelector').value; applyBackground(bg);
    localStorage.setItem('appBackground', bg);
});
function applyBackground(bgClass) { mainBody.className = 'animated-bg ' + bgClass; currentBg = bgClass; }

// Exportar/Importar (Para no perder datos nunca)
document.getElementById('btnExportData').addEventListener('click', () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(signaturesData));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "firmas_backup.json");
    document.body.appendChild(downloadAnchorNode); downloadAnchorNode.click(); downloadAnchorNode.remove();
});

document.getElementById('fileImportData').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const importedData = JSON.parse(event.target.result);
            if(Array.isArray(importedData)) {
                signaturesData = importedData; saveData(); alert("Backup cargado con éxito. Recargando..."); location.reload();
            }
        } catch(err) { alert("Archivo inválido."); }
    };
    reader.readAsText(file);
});

// Mirar todas (Quita la UI para ver la pecera)
document.getElementById('btnViewAll').addEventListener('click', () => {
    uiContainer.style.display = 'none';
    const backBtn = document.createElement('button'); backBtn.textContent = 'Volver'; backBtn.className = 'action-btn warning-btn'; backBtn.style.position = 'absolute'; backBtn.style.top = '20px'; backBtn.style.left = '20px'; backBtn.style.zIndex = '1000';
    document.body.appendChild(backBtn);
    backBtn.addEventListener('click', () => { uiContainer.style.display = 'flex'; backBtn.remove(); });
});

init();