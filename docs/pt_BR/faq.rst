Perguntas frequentes
====================

Canvas preto / mensagem de WebGL2
---------------------------------

A GPU ou o navegador recusou o contexto WebGL2. Use Chromium com
aceleração de hardware; área remota e VMs pedem o driver 3D ligado.

Salvar pede pasta toda vez
--------------------------

Navegadores não-Chromium não retêm permissão de pasta: use **Salvar
projeto embutido** / **Salvar projeto embutido como** no armazenamento
do navegador, ou use Chromium para projetos em pasta de verdade.

O Pixel Dither pinta chapado com mouse
--------------------------------------

O mouse sempre lê pressão máxima e o padrão Bayer enche. Baixe o
**Fluxo** (visível em toda ponta): ele ralenta o dithering como a
pressão leve da caneta.

A paleta lista ferramentas e filtros também
-------------------------------------------

Sim — a paleta desktop do ``Ctrl+K`` lista toda ferramenta e filtro
pelo nome visível (por exemplo "Pincel" ou "Desfoque gaussiano"; ids
internos como ``tool-brush`` não são pesquisados), inclusive ações que
exigem seleção flutuante (que informam o motivo do bloqueio). A paleta
também lista operações de camada/quadro/contexto que não têm outro botão
e aceita navegação com setas Cima/Baixo.

Uma importação falhou
---------------------

Arquivos corrompidos, com senha ou sem suporte abortam antes de tocar
o projeto; a barra de status dá o motivo. Para **importações de projeto
completo** (Aseprite/PSD/XCF/Kra), teste a limpeza de importação
(nenhuma/ajustar/cortar/cortar+ajustar) para texturas estranhas;
aberturas nativas de projeto nunca limpam texturas.

Onde estão meus arquivos?
-------------------------

Projetos em pasta guardam ``project.gpa`` por padrão (JSON zipado; ou
um ``project.json`` simples quando esse modo de arquivo de projeto está
selecionado) mais pastas de conteúdo como ``textures/``, ``texts/``,
``svgs/``, ``3dmodels/`` e ``history/`` opcional; tilemaps, regiões,
etiquetas de animação e acervos inline ficam dentro do arquivo de dados
do projeto. Projetos embutidos vivem no armazenamento do navegador;
**Arquivo > Exportar projeto > Exportar projeto completo** baixa um
pacote ``.gpp`` para trocar de máquina (reimportável por **Enviar
projeto** no menu Arquivo onde a File System Access API não existe, ou
pela entrada ``upload-project`` da paleta no desktop Chromium).
