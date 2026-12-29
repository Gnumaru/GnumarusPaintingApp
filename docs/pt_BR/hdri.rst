Imagens HDRI brutas
===================

Um conteúdo de célula de **HDRI bruto** referencia uma imagem de alta
faixa dinâmica importada (Radiance ``.hdr`` ou OpenEXR ``.exr``) e exibe
uma prévia com mapeamento de tons. O arquivo original é preservado
literalmente e nunca é editado pelo aplicativo.

Importação e armazenamento
--------------------------

Use **Arquivo > Importar imagem HDRI** (também a ação
``import-hdri-image``) ou solte um arquivo ``.hdr``/``.exr`` sobre o
canvas. Arquivos HDRI são guardados crus em ``hdri/<id>.<ext>`` dentro
da pasta do projeto, mantendo os bytes e a extensão exatamente como
importados, independentemente das configurações de armazenamento de
texturas. Eles têm uma aba própria **HDRIs** no :doc:`content_manager`.

* Importações HDRI só entram em células que ainda não têm conteúdo de
  célula; uma célula ocupada mostra um aviso de erro e nada é alterado.
* Extensões erradas, arquivos vazios e arquivos corrompidos mostram um
  aviso de erro e não importam nada.
* Um conteúdo HDRI existente pode trocar sua referência para qualquer
  HDRI importado (``.hdr`` ou ``.exr``) por **Selecionar HDRI** no menu de
  contexto da célula; isso nunca modifica os arquivos crus.

Células HDRI são um tipo de conteúdo diferente das texturas normais. Não
aceitam edição destrutiva: pintura, borracha, preenchimento, filtros,
ajustes e cortar/redimensionar são bloqueados com um aviso. As
ferramentas de transformação não destrutiva da célula (mover/rotacionar/
escalar/inclinar/espelhar em 2D e inclinar em 3D) continuam valendo para o
conteúdo da célula, como nos outros conteúdos derivados.

Mapeamento de tons
------------------

**Editar > Editar tonemapping do HDRI** (também a ação
``edit-hdri-tonemapping`` e o menu de contexto da célula) abre uma janela
flutuante arrastável para a célula HDRI ativa. As configurações de
mapeamento de tons ficam guardadas por recurso HDRI nos dados do
projeto, então todas as células que referenciam aquele HDRI as
compartilham. As mudanças atualizam canvas e miniaturas ao vivo;
**Cancelar** restaura os valores de quando a janela abriu, **Aplicar**
confirma os valores atuais sem fechar e **OK** confirma e fecha.

Os operadores e parâmetros seguem as opções do visualizador OpenHDR:

* **Exposição (linear)** — exposição em EV; multiplica por ``2^EV``,
  limita e aplica gama de exibição.
* **Fotográfico (Reinhard)** — chave da imagem (alfa) e ponto branco; usa
  a luminância média logarítmica da imagem para reprodução fotográfica
  global.
* **Gama** — exposição (EV) e expoente de gama antes da gama de exibição.
* **Logarítmico** — base do logaritmo e luminância máxima.
* **Cor falsa** — luminância máxima; mapeia a luminância para uma rampa
  HSV azul-para-vermelho para inspecionar valores HDR.
* **ACES** — exposição (EV); matrizes de entrada/saída do ajuste ACES
  RRT+ODT.

Internamente, arquivos HDRI são decodificados pelos loaders HDR/EXR já
existentes do three.js para uma prévia RGB linear em cache com no máximo
1024 pixels no maior lado, mantendo a memória limitada mesmo em mapas de
ambiente grandes. A primeira decodificação é assíncrona; a célula é
renderizada quando fica pronta. Os arquivos crus entram nos saves do
projeto, pacotes completos do projeto e na ação **Recarregar todos os
conteúdos exceto texturas**.
