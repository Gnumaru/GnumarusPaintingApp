Painéis de quadrinhos
========================

A ferramenta **painel** coloca um conteúdo de painel de quadrinhos na
célula ativa: uma cor sólida de papel com buracos poligonais
("janelas" mostrando as camadas de baixo), cada buraco com uma
moldura centralizada opcional. O painel cobre o canvas inteiro, então
os vãos entre buracos aparecem como sarjetas na cor do papel. Tudo é
não destrutivo: nenhuma textura é tocada, e cada gesto é desfazível.

Desenhe buracos com os sub-modos retângulo ou polígono (polígono
confirma no botão direito, cancela no Esc), selecione com o sub-modo
de seleção (um clique dentro do buraco o seleciona, Apagar buraco o
remove), e divida o buraco selecionado com a faca: arraste uma linha
sobre ele e o buraco se divide em dois, abrindo uma sarjeta ao longo
do corte (as duas metades herdam a moldura; segurar ``Shift`` fixa o
corte em passos de 15 graus mantendo o comprimento do arrasto). Só o buraco selecionado
é cortado.

A barra de opções tem o sub-modo, a cor do papel, a largura/cor da
moldura padrão de buracos novos (com um buraco selecionado, edita a
moldura dele), e a sarjeta da faca. Ferramentas de pintura recusam
células de painel com dica de rasterizar primeiro; **Rasterizar
painel de quadrinhos** no menu da célula converte papel mais buracos
em pixels comuns.
