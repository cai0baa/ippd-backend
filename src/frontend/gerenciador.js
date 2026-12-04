const cadastro = document.querySelector('#cadastro');
const lista = document.querySelector('#lista');
const mensagem = document.querySelector('#mensagem');
const dialogo = document.querySelector('dialog');
const edicao = document.querySelector('#edicao');
const erroEdicao = edicao.querySelector('[role="alert"]');
const recurso = cadastro.dataset.recurso;
const tarefas = recurso === 'tasks';
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
let idEmEdicao;
let gravando = false;
let leituraAtual = 0;

edicao.prepend(cadastro.querySelector('.campos').cloneNode(true));

async function requisicao(metodo, id, dados) {
  const rota = id === undefined ? '/' + recurso : '/' + recurso + '/' + id;
  const opcoes = { method: metodo };
  if (dados !== undefined) {
    opcoes.headers = { 'Content-Type': 'application/json' };
    opcoes.body = JSON.stringify(dados);
  }
  const resposta = await fetch(rota, opcoes);
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => ({}));
    const texto = [erro.message].flat().filter(Boolean).join(' ');
    throw new Error(texto || 'A API retornou o erro ' + resposta.status + '.');
  }
  if (metodo === 'GET') return resposta.json();
}

function dadosDoFormulario(form) {
  const dados = {};
  for (const campo of form.querySelectorAll('input')) {
    dados[campo.name] = campo.type === 'number' ? campo.valueAsNumber : campo.value.trim();
    if (dados[campo.name] === '') throw new Error('Preencha o campo de texto.');
  }
  if (tarefas && dados.fim < dados.inicio) {
    throw new Error('O fim do intervalo precisa ser maior ou igual ao início.');
  }
  return dados;
}

function abrirEdicao(item) {
  idEmEdicao = item.id;
  for (const campo of edicao.querySelectorAll('input')) campo.value = item[campo.name];
  erroEdicao.textContent = '';
  dialogo.showModal();
}

function botao(texto, classe, acao) {
  const elemento = document.createElement('button');
  elemento.type = 'button';
  elemento.textContent = texto;
  elemento.className = classe;
  elemento.addEventListener('click', acao);
  return elemento;
}

function paragrafo(texto) {
  const elemento = document.createElement('p');
  elemento.textContent = texto;
  return elemento;
}

function cartao(item) {
  const artigo = document.createElement('article');
  const titulo = document.createElement('h3');
  titulo.textContent = tarefas ? item.descricao : item.nome;
  artigo.append(titulo);
  if (tarefas) {
    artigo.append(paragrafo('Intervalo: ' + item.inicio + ' até ' + item.fim), paragrafo('Status: ' + item.status));
  } else {
    artigo.append(paragrafo('Preço: ' + moeda.format(item.preco)), paragrafo('Estoque: ' + item.estoque));
  }
  artigo.append(botao('Editar', 'editar', () => abrirEdicao(item)));
  if (tarefas) {
    for (const [status, rotulo] of [['PROCESSANDO', 'Marcar como processando'], ['CONCLUIDA', 'Marcar como concluída']]) {
      const mudar = botao(rotulo, status.toLowerCase(), () =>
        gravar(() => requisicao('PATCH', item.id, { status }), 'Status atualizado.'));
      mudar.disabled = item.status === status;
      artigo.append(mudar);
    }
  }
  artigo.append(botao('Excluir', 'excluir', () => {
    if (confirm(tarefas ? 'Deseja excluir esta tarefa?' : 'Deseja excluir este produto?')) {
      gravar(() => requisicao('DELETE', item.id), tarefas ? 'Tarefa excluída.' : 'Produto excluído.');
    }
  }));
  return artigo;
}

async function carregarLista() {
  const leitura = ++leituraAtual;
  try {
    const itens = await requisicao('GET');
    if (leitura !== leituraAtual) return;
    lista.replaceChildren(...itens.map(cartao));
    if (!itens.length) {
      lista.append(paragrafo(tarefas ? 'Nenhuma tarefa cadastrada.' : 'Nenhum produto cadastrado.'));
    }
  } catch (erro) {
    if (leitura === leituraAtual) mensagem.textContent = 'Erro ao carregar a lista. ' + erro.message;
  }
}

async function gravar(operacao, sucesso) {
  if (gravando) return;
  gravando = true;
  try {
    await operacao();
    mensagem.textContent = sucesso;
    await carregarLista();
  } catch (erro) {
    (dialogo.open ? erroEdicao : mensagem).textContent = erro.message;
  } finally {
    gravando = false;
  }
}

cadastro.addEventListener('submit', (evento) => {
  evento.preventDefault();
  gravar(async () => {
    await requisicao('POST', undefined, dadosDoFormulario(cadastro));
    cadastro.reset();
  }, tarefas ? 'Tarefa cadastrada com sucesso!' : 'Produto cadastrado com sucesso!');
});

edicao.addEventListener('submit', (evento) => {
  evento.preventDefault();
  gravar(async () => {
    await requisicao('PATCH', idEmEdicao, dadosDoFormulario(edicao));
    dialogo.close();
  }, 'Alterações salvas.');
});

document.querySelector('#cancelar').addEventListener('click', () => dialogo.close());
dialogo.addEventListener('click', (evento) => {
  if (evento.target !== dialogo) return;
  const caixa = dialogo.getBoundingClientRect();
  if (evento.clientX < caixa.left || evento.clientX > caixa.right ||
      evento.clientY < caixa.top || evento.clientY > caixa.bottom) dialogo.close();
});
document.querySelector('#atualizar').addEventListener('click', () => {
  mensagem.textContent = '';
  carregarLista();
});
carregarLista();
