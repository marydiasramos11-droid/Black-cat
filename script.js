const gato = document.querySelector(`.gato`);
const background = document.querySelector(`.background`);
const gameShell = document.getElementById('gameShell');
const telaGameOver = document.getElementById('gameOver');
const elementoPlacar = document.getElementById('placar');
const botaoSom = document.getElementById('botaoSom');
const avisoAnimal = document.getElementById('avisoAnimal');
const textoPontuacao = document.getElementById('pontuacaoFinal');
const valorRecorde = document.getElementById('valorRecorde');
const gatoLeftInicial = 80;
const alturaGato = 60;
const alturaCalopsita = 32;
const chaveRecorde = 'blackCatRecorde';
const chavePreferenciaMusica = 'blackCatMusicaAtivada';
const tiposAnimaisAleatorios = [
    'cachorro',
    'pinscher',
    'gato-branco',
    'calopsita',
    'gato-branco-preto',
    'calopsita-branca'
];
const mensagensPorAnimal = {
    cachorro: 'Cuidado com o Jack',
    pinscher: 'Cuidado com o Elfo',
    'gato-branco': 'Cuidado com a Rebeca',
    calopsita: 'Cuidado com a Natalina',
    'gato-branco-preto': 'Cuidado com o Nicolas',
    'calopsita-branca': 'Cuidado com a Meg'
};
const avisosExibidos = new Set();

let isGameStart = false;
let jogoEncerrado = false;
let isJumping = false;
let position = 0;
let pulos = 0;
let viraLatasCriados = 0;
let pinschersCriados = 0;
let calopsitasCriadas = 0;
let gatosBrancosCriados = 0;
let gatosBrancosPretosCriados = 0;
let calopsitasBrancasCriadas = 0;
let animaisAleatoriosCriados = 0;
let obstaculoTimeout = null;
const intervalosObstaculos = new Map();
let gatoLeft = gatoLeftInicial;
let jumpAnimationId = null;
let backgroundAnimationId = null;
let ultimoFrameFundo = null;
let posicaoFundo = 0;
let inicioAceleracaoFrenesi = null;
let intensidadeFrenesi = 0;
let recorde = carregarRecorde();
let musicaAtivada = carregarPreferenciaMusica();

let audioCtx = null;
let musicaInterval = null;
let notaIndex = 0;
let filtroMusica = null;
let ganhoMusica = null;
let ruidoMusica = null;
let proximaNota = 0;

const notasMusica = [
    659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25, 0,
    523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 440, 0,
    440, 523.25, 659.25, 880, 783.99, 659.25, 523.25, 0,
    392, 493.88, 587.33, 783.99, 698.46, 587.33, 493.88, 0
];
const notasBaixo = {
    0: 130.81,
    4: 196,
    8: 110,
    12: 164.81,
    16: 87.31,
    20: 130.81,
    24: 98,
    28: 146.83
};
const duracaoPassoMusical = 60 / 128 / 2;
const duracaoAceleracaoFrenesi = 2500;
const larguraFaixaFundo = 800;
const velocidadeFundoNormal = larguraFaixaFundo / 3.85;
const volumeMusica = 0.7;

function carregarRecorde() {
    try {
        const recordeSalvo = window.localStorage.getItem(chaveRecorde);
        const valor = Number(recordeSalvo);
        return recordeSalvo !== null && Number.isSafeInteger(valor) && valor >= 0 ? valor : 0;
    } catch (error) {
        console.error('Não foi possível carregar o recorde salvo.', error);
        return 0;
    }
}

function salvarRecorde() {
    try {
        window.localStorage.setItem(chaveRecorde, String(recorde));
    } catch (error) {
        console.error('Não foi possível salvar o novo recorde.', error);
    }
}

function carregarPreferenciaMusica() {
    try {
        return window.localStorage.getItem(chavePreferenciaMusica) !== 'false';
    } catch (error) {
        console.error('Não foi possível carregar a preferência de música.', error);
        return true;
    }
}

function salvarPreferenciaMusica() {
    try {
        window.localStorage.setItem(chavePreferenciaMusica, String(musicaAtivada));
    } catch (error) {
        console.error('Não foi possível salvar a preferência de música.', error);
    }
}

function prepararAudio() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return false;

        audioCtx = new AudioContextClass();
        filtroMusica = audioCtx.createBiquadFilter();
        filtroMusica.type = 'lowpass';
        filtroMusica.frequency.value = 1400;
        filtroMusica.Q.value = 0.6;

        ganhoMusica = audioCtx.createGain();
        ganhoMusica.gain.value = volumeMusica;
        filtroMusica.connect(ganhoMusica);
        ganhoMusica.connect(audioCtx.destination);

        ruidoMusica = audioCtx.createBuffer(1, audioCtx.sampleRate, audioCtx.sampleRate);
        const dadosRuido = ruidoMusica.getChannelData(0);
        for (let i = 0; i < dadosRuido.length; i++) {
            dadosRuido[i] = Math.random() * 2 - 1;
        }
    }

    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    return true;
}

function tocarTom(frequencia, inicio, duracao, tipo, volume) {
    const oscilador = audioCtx.createOscillator();
    const ganho = audioCtx.createGain();
    oscilador.type = tipo;
    oscilador.frequency.setValueAtTime(frequencia, inicio);
    ganho.gain.setValueAtTime(0.0001, inicio);
    ganho.gain.exponentialRampToValueAtTime(volume, inicio + 0.018);
    ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);
    oscilador.connect(ganho);
    ganho.connect(filtroMusica);
    oscilador.start(inicio);
    oscilador.stop(inicio + duracao + 0.03);
}

function tocarChimbal(inicio) {
    const fonte = audioCtx.createBufferSource();
    const filtro = audioCtx.createBiquadFilter();
    const ganho = audioCtx.createGain();

    fonte.buffer = ruidoMusica;
    filtro.type = 'highpass';
    filtro.frequency.value = 5000;
    ganho.gain.setValueAtTime(0.08, inicio);
    ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.04);
    fonte.connect(filtro);
    filtro.connect(ganho);
    ganho.connect(ganhoMusica);
    fonte.start(inicio);
    fonte.stop(inicio + 0.05);
}

function tocarNota(indice, inicio) {
    const nota = notasMusica[indice];

    if (nota) {
        tocarTom(nota, inicio, 0.2, 'square', 0.22);
        tocarTom(nota / 2, inicio, 0.22, 'triangle', 0.11);
    }

    if (notasBaixo[indice]) {
        tocarTom(notasBaixo[indice], inicio, 0.34, 'triangle', 0.23);
    }

    if (indice % 2 === 1) {
        tocarChimbal(inicio);
    }
}

function agendarMusica() {
    if (!audioCtx || !isGameStart || jogoEncerrado) return;
    if (proximaNota < audioCtx.currentTime) {
        proximaNota = audioCtx.currentTime + 0.05;
    }

    while (proximaNota < audioCtx.currentTime + 0.25) {
        tocarNota(notaIndex, proximaNota);
        notaIndex = (notaIndex + 1) % notasMusica.length;
        proximaNota += duracaoPassoMusical * (1 - 0.2 * intensidadeFrenesi);
    }
}

function iniciarMusica() {
    pararMusica();
    if (!musicaAtivada || !prepararAudio()) return;

    notaIndex = 0;
    proximaNota = audioCtx.currentTime + 0.06;
    musicaInterval = setInterval(agendarMusica, 40);
}

function pararMusica() {
    clearInterval(musicaInterval);
    musicaInterval = null;
}

function atualizarBotaoSom() {
    botaoSom.textContent = musicaAtivada ? '🔊' : '🔇';
    botaoSom.setAttribute('aria-label', musicaAtivada ? 'Desativar música' : 'Ativar música');
    botaoSom.setAttribute('aria-pressed', String(musicaAtivada));
}

function alternarSom() {
    musicaAtivada = !musicaAtivada;
    salvarPreferenciaMusica();
    atualizarBotaoSom();

    if (ganhoMusica && audioCtx) {
        const instante = audioCtx.currentTime;
        ganhoMusica.gain.cancelScheduledValues(instante);
        ganhoMusica.gain.setTargetAtTime(musicaAtivada ? volumeMusica : 0, instante, 0.015);
    }

    if (musicaAtivada) {
        if (isGameStart && !jogoEncerrado) {
            iniciarMusica();
        }
    } else {
        pararMusica();
    }
}

function animarFundo(tempoAtual) {
    if (!isGameStart || jogoEncerrado) {
        backgroundAnimationId = null;
        ultimoFrameFundo = null;
        return;
    }

    if (ultimoFrameFundo === null) {
        ultimoFrameFundo = tempoAtual;
    }

    const delta = Math.min((tempoAtual - ultimoFrameFundo) / 1000, 0.05);
    ultimoFrameFundo = tempoAtual;

    if (pulos >= 20 && inicioAceleracaoFrenesi === null) {
        inicioAceleracaoFrenesi = tempoAtual;
    }

    if (inicioAceleracaoFrenesi !== null) {
        const progresso = Math.min((tempoAtual - inicioAceleracaoFrenesi) / duracaoAceleracaoFrenesi, 1);
        intensidadeFrenesi = progresso * progresso * (3 - 2 * progresso);
    }

    posicaoFundo = (posicaoFundo + delta * velocidadeFundoNormal * (1 + 0.3 * intensidadeFrenesi)) % larguraFaixaFundo;
    background.style.backgroundPositionX = -posicaoFundo + 'px';
    backgroundAnimationId = requestAnimationFrame(animarFundo);
}

function iniciarAnimacaoFundo() {
    ultimoFrameFundo = null;
    backgroundAnimationId = requestAnimationFrame(animarFundo);
}


function atualizarPlacar() {
    const valorPlacar = document.getElementById('valorPlacar');

    if (valorPlacar) {
        valorPlacar.innerText = pulos;
    }

    if (pulos > recorde) {
        recorde = pulos;
        salvarRecorde();
    }

    if (valorRecorde) {
        valorRecorde.innerText = recorde;
    }
}

function handleGamePointerDown(event) {
    if (!isGameStart || jogoEncerrado || event.target.closest('#botaoSom') || isJumping) return;

    jump();
}

function handleKeyUp(event) {
    if (event.code === 'Space' || event.code === 'ArrowUp') {
        if (!isGameStart || jogoEncerrado || isJumping) return;

        event.preventDefault();
        jump();
    }
}

function jump() {
    isJumping = true;
    gatoLeft = gatoLeftInicial;
    gato.style.transition = 'none';
    gato.style.left = gatoLeft + 'px';
    const alturaDoPulo = 125;
    const duracao = 700;
    const inicio = performance.now();

    const animarPulo = (tempoAtual) => {
        if (jogoEncerrado) {
            isJumping = false;
            jumpAnimationId = null;
            gato.style.transform = 'none';
            return;
        }

        const progresso = Math.min((tempoAtual - inicio) / duracao, 1);
        const curvaVertical = Math.sin(progresso * Math.PI);

        position = alturaDoPulo * curvaVertical;
        gato.style.bottom = position + 'px';
        gato.style.transform = `rotate(${-8 * curvaVertical}deg) scaleX(${1 + 0.06 * curvaVertical}) scaleY(${1 - 0.05 * curvaVertical})`;

        if (progresso < 1) {
            jumpAnimationId = requestAnimationFrame(animarPulo);
        } else {
            position = 0;
            gato.style.bottom = '0px';
            gato.style.transform = 'none';
            isJumping = false;
            jumpAnimationId = null;
        }
    };

    jumpAnimationId = requestAnimationFrame(animarPulo);
}

function mostrarAvisoAnimal(classeObstaculo) {
    const mensagem = mensagensPorAnimal[classeObstaculo];
    if (!mensagem || avisosExibidos.has(classeObstaculo)) return;

    avisosExibidos.add(classeObstaculo);
    avisoAnimal.classList.remove('visivel');
    avisoAnimal.textContent = mensagem;
    void avisoAnimal.offsetWidth;
    avisoAnimal.classList.add('visivel');
}

function limparObstaculos() {
    clearTimeout(obstaculoTimeout);
    obstaculoTimeout = null;

    intervalosObstaculos.forEach((obstaculo, intervalo) => {
        clearInterval(intervalo);
        if (obstaculo.parentElement === background) {
            background.removeChild(obstaculo);
        }
    });
    intervalosObstaculos.clear();
}

function limparIntervaloObstaculo(intervalo) {
    clearInterval(intervalo);
    intervalosObstaculos.delete(intervalo);
}

function entrarEmTelaCheiaNoMobile() {
    const dispositivoMovel = window.matchMedia('(max-width: 900px), (pointer: coarse)').matches;
    if (!dispositivoMovel) return;

    document.body.classList.add('tela-cheia-mobile');

    if (typeof gameShell.requestFullscreen !== 'function') {
        console.warn('Este navegador não oferece suporte à tela cheia por API; usando o modo de tela cheia visual.');
        return;
    }

    gameShell.requestFullscreen().catch((error) => {
        console.error('Não foi possível ativar a tela cheia; usando o modo de tela cheia visual.', error);
    });
}

function startGame(solicitarTelaCheia = true) {
    limparObstaculos();
    if (backgroundAnimationId !== null) {
        cancelAnimationFrame(backgroundAnimationId);
        backgroundAnimationId = null;
    }
    if (jumpAnimationId !== null) {
        cancelAnimationFrame(jumpAnimationId);
        jumpAnimationId = null;
    }

    isGameStart = true
    jogoEncerrado = false;
    isJumping = false;
    position = 0;
    gatoLeft = gatoLeftInicial;
    gato.style.bottom = '0px';
    gato.style.left = gatoLeftInicial + 'px';
    gato.style.transform = 'none';
    gato.style.transition = '';
    pulos = 0;
    viraLatasCriados = 0;
    pinschersCriados = 0;
    calopsitasCriadas = 0;
    gatosBrancosCriados = 0;
    gatosBrancosPretosCriados = 0;
    calopsitasBrancasCriadas = 0;
    animaisAleatoriosCriados = 0;
    avisosExibidos.clear();
    avisoAnimal.classList.remove('visivel');
    avisoAnimal.textContent = '';
    intensidadeFrenesi = 0;
    inicioAceleracaoFrenesi = null;
    posicaoFundo = 0;
    background.style.backgroundPositionX = '0px';

    atualizarPlacar();
    gameShell.classList.add('ativo');
    background.style.display = 'block';
    if (solicitarTelaCheia) {
        entrarEmTelaCheiaNoMobile();
    }
    document.getElementById('inicio').style.display = 'none';
    telaGameOver.style.display = 'none';
    iniciarAnimacaoFundo();
    iniciarMusica();
    createObstaculo()
}

function ativarGameOver() {
    jogoEncerrado = true;
    if (backgroundAnimationId !== null) {
        cancelAnimationFrame(backgroundAnimationId);
        backgroundAnimationId = null;
    }
    if (jumpAnimationId !== null) {
        cancelAnimationFrame(jumpAnimationId);
        jumpAnimationId = null;
    }
    limparObstaculos();
    pararMusica();

    if (textoPontuacao) {
        textoPontuacao.innerText = `${pulos} pontos`;
    }

    telaGameOver.style.display = 'flex';
}

function reiniciarJogo() {
    startGame(false);
}


function createObstaculo() {
    if (isGameStart && !jogoEncerrado) {
        const dificuldadeAlta = pulos >= 5;

        const obstaculo = document.createElement('div');
        const sequenciaAnimaisConcluida = viraLatasCriados >= 4
            && pinschersCriados >= 4
            && gatosBrancosCriados >= 3
            && calopsitasCriadas >= 4
            && gatosBrancosPretosCriados >= 4
            && calopsitasBrancasCriadas >= 4;
        let classeObstaculo;

        if (sequenciaAnimaisConcluida) {
            animaisAleatoriosCriados++;
            const indiceAleatorio = Math.floor(Math.random() * tiposAnimaisAleatorios.length);
            classeObstaculo = tiposAnimaisAleatorios[indiceAleatorio];
        } else if (viraLatasCriados < 4) {
            viraLatasCriados++;
            classeObstaculo = 'cachorro';
        } else if (pinschersCriados < 4) {
            pinschersCriados++;
            classeObstaculo = 'pinscher';
        } else if (gatosBrancosCriados < 3) {
            gatosBrancosCriados++;
            classeObstaculo = 'gato-branco';
        } else if (calopsitasCriadas < 4) {
            calopsitasCriadas++;
            classeObstaculo = 'calopsita';
        } else if (gatosBrancosPretosCriados < 4) {
            gatosBrancosPretosCriados++;
            classeObstaculo = 'gato-branco-preto';
        } else if (calopsitasBrancasCriadas < 4) {
            calopsitasBrancasCriadas++;
            classeObstaculo = 'calopsita-branca';
        } else {
            throw new Error('A sequência de animais está inconsistente.');
        }

        mostrarAvisoAnimal(classeObstaculo);

        const dificuldadeRapida = animaisAleatoriosCriados >= 5;
        const ehGatoBranco = classeObstaculo === 'gato-branco' || classeObstaculo === 'gato-branco-preto';
        const ehCalopsita = classeObstaculo === 'calopsita' || classeObstaculo === 'calopsita-branca';
        const larguraObstaculo = classeObstaculo === 'cachorro' ? 66 : (ehGatoBranco ? 44 : 48);

        let velocidadePasso = 10;

        if (dificuldadeRapida) {
            velocidadePasso = 19;
        } else if (dificuldadeAlta) {
            velocidadePasso = 14;
        }

        const tempoBaseMinimo = dificuldadeRapida ? 750 : (dificuldadeAlta ? 1100 : 1800);
        const tempoBaseVariacao = dificuldadeRapida ? 800 : (dificuldadeAlta ? 1200 : 1800);
        const tempoMinimo = tempoBaseMinimo + (600 - tempoBaseMinimo) * intensidadeFrenesi;
        const tempoVariacao = tempoBaseVariacao + (550 - tempoBaseVariacao) * intensidadeFrenesi;
        const larguraCenario = background.clientWidth || 1000;
        let obstaculoPosition = Math.max(larguraCenario, gatoLeftInicial + larguraObstaculo + 100);
        const posicaoInicialObstaculo = obstaculoPosition;
        const limiteDescida = gatoLeftInicial + 170;
        const distanciaDescida = Math.max(posicaoInicialObstaculo - limiteDescida, 1);
        const tempoAleatorio = Math.random() * tempoVariacao + tempoMinimo;
        let alturaCalopsitaAtual = 138;

        obstaculo.classList.add(classeObstaculo);
        obstaculo.style.left = obstaculoPosition + 'px';
        if (ehCalopsita) {
            obstaculo.style.bottom = alturaCalopsitaAtual + 'px';
        }
        background.appendChild(obstaculo);

        let contouObstaculo = false;

        let leftInterval = setInterval(() => {
            if (jogoEncerrado) {
                limparIntervaloObstaculo(leftInterval);
                return;
            }


            const gatoDireita = gatoLeft + 38;
            const obstaculoDireita = obstaculoPosition + larguraObstaculo;
            const encostouNaHorizontal = obstaculoDireita > gatoLeft + 16 && obstaculoPosition < gatoDireita;
            let encostouNaAltura = position <= 45;

            if (ehCalopsita) {
                const progressoDescida = Math.min(
                    Math.max((posicaoInicialObstaculo - obstaculoPosition) / distanciaDescida, 0),
                    1
                );
                alturaCalopsitaAtual = 138 - (106 * progressoDescida);
                obstaculo.style.bottom = alturaCalopsitaAtual + 'px';
                encostouNaAltura = position < alturaCalopsitaAtual + alturaCalopsita
                    && position + alturaGato > alturaCalopsitaAtual;
            }

            if (encostouNaHorizontal && encostouNaAltura) {
                limparIntervaloObstaculo(leftInterval);
                if (obstaculo.parentElement === background) {
                    background.removeChild(obstaculo);
                }

                ativarGameOver();

            } else if (!contouObstaculo && obstaculoDireita < gatoLeftInicial) {
                contouObstaculo = true;
                pulos++;
                atualizarPlacar();

            } else if (obstaculoPosition < -larguraObstaculo) {
                limparIntervaloObstaculo(leftInterval);
                if (obstaculo.parentElement === background) {
                    background.removeChild(obstaculo);
                }
            } else {
                const velocidadeAtual = velocidadePasso + (22 - velocidadePasso) * intensidadeFrenesi;
                obstaculoPosition -= velocidadeAtual;
                obstaculo.style.left = obstaculoPosition + 'px';
            }
        }, 20);
        intervalosObstaculos.set(leftInterval, obstaculo);

        obstaculoTimeout = setTimeout(createObstaculo, tempoAleatorio);
    }
}



background.addEventListener('pointerdown', handleGamePointerDown);
document.addEventListener('keydown', handleKeyUp);
document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
        document.body.classList.remove('tela-cheia-mobile');
    }
});
atualizarBotaoSom();

