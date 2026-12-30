/* Catálogo inicial. Fichas resumidas; campos sem confirmação ficam em branco.
   Para acrescentar um modelo ao catálogo fixo, copie uma linha e ajuste.
   Ordem: id, marca, nome, referência, estilo, movimento, calibre, diâmetro (mm), resistência (m), receita 3D, extras */
(function () {
  const A = 'Automático', Q = 'Quartzo', C = 'Corda manual', S = 'Solar';
  const merg = (o = {}) => ({ bisel: 'mergulho', indices: 'pontos', ponteiros: 'esporte', data: '3', ...o });
  const couro = (c = '#17181c') => ({ pulseira: 'couro', corPulseira: c }), bor = (c = '#1c1d21') => ({ pulseira: 'borracha', corPulseira: c });
  const res = (c = '#1c1d21') => ({ caixa: 'resina', corCaixa: c, ...bor(c) });
  const L = [
    ['cartier-wsta0041', 'Cartier', 'Tank Must (grande)', 'WSTA0041', 'Dress', Q, '', 25.5, 30, { forma: 'retangular', mostrador: '#ecebe6', indices: 'romanos', ponteiros: 'espada', corPonteiros: 'azul', corSegundos: 'nenhum', ...couro() }, { altura: 33.7, espessura: 6.6 }],
    ['cartier-wsta0040', 'Cartier', 'Tank Must (extragrande)', 'WSTA0040', 'Dress', A, '1847 MC', 31, 30, { forma: 'retangular', mostrador: '#ecebe6', indices: 'romanos', ponteiros: 'espada', corPonteiros: 'azul', data: '6', ...couro() }, { altura: 41, espessura: 8.4 }],
    ['cartier-wssa0018', 'Cartier', 'Santos de Cartier (grande)', 'WSSA0018', 'Bracelete Integrado', A, '1847 MC', 39.8, 100, { forma: 'quadrado', mostrador: '#ecebe6', indices: 'romanos', ponteiros: 'espada', corPonteiros: 'azul', data: '6' }],
    ['casio-f91w', 'Casio', 'F-91W', 'F-91W-1', 'Digital', Q, 'Módulo 593', 35.2, 30, { forma: 'digital', mostrador: '#17181c', corMarcas: '#6f9bd6', ...res() }, { ano: 1989, altura: 38.2, espessura: 8.5 }],
    ['casio-a158w', 'Casio', 'A158W', 'A158WA-1', 'Digital', Q, '', 33.2, null, { forma: 'digital', mostrador: '#17181c', corMarcas: '#6f9bd6', caixa: 'aco', pulseira: 'aco5' }],
    ['casio-dw5600e', 'Casio', 'G-Shock DW-5600E', 'DW-5600E-1V', 'Digital', Q, '', 42.8, 200, { forma: 'digital', mostrador: '#1b1c20', corMarcas: '#b3202a', ...res('#202126') }, { ano: 1996, espessura: 13.4 }],
    ['casio-ga2100', 'Casio', 'G-Shock GA-2100', 'GA-2100-1A1', 'Digital', Q, '', 45.4, 200, { forma: 'octogonal', mostrador: '#1b1c20', indices: 'bastao', corIndices: '#2c2d31', corLume: '#3a3b40', ponteiros: 'esporte', corPonteiros: 'branco', corSegundos: 'nenhum', visor: 'baixo', ...res('#1a1b1f') }, { espessura: 11.8, ano: 2019 }],
    ['citizen-bn0150', 'Citizen', 'Promaster Diver', 'BN0150-28E', 'Diver', S, 'Eco-Drive E168', 44, 200, merg({ mostrador: '#15161a', ...bor() }), { lug: 20 }],
    ['citizen-bn0151', 'Citizen', 'Promaster Diver', 'BN0151-09L', 'Diver', S, 'Eco-Drive E168', 44, 200, merg({ mostrador: '#16294f', corBisel: '#16294f', ...bor('#17233f') }), { lug: 20 }],
    ['citizen-nj0150', 'Citizen', 'Tsuyosa', 'NJ0150-81Z', 'Bracelete Integrado', A, '8210', 40, 50, { forma: 'tonneau', mostrador: '#e2ad1c', textura: 'raiado', data: '3', corMarcas: '#17181c' }],
    ['gs-sbga211', 'Grand Seiko', 'Snowflake', 'SBGA211', 'Dress', 'Spring Drive', '9R65', 41, 100, { caixa: 'titanio', mostrador: '#f3f4f3', textura: 'granulado', ponteiros: 'dauphine', corSegundos: '#2a55d8', data: '3' }],
    ['hamilton-h69439931', 'Hamilton', 'Khaki Field Mechanical', 'H69439931', 'Outro', C, 'H-50', 38, 50, { mostrador: '#17181b', textura: 'granulado', indices: 'campo', ponteiros: 'espada', corPonteiros: 'branco', pulseira: 'nylon', corPulseira: '#4d5239', corPulseira2: '#4d5239' }, { lug: 20, espessura: 9.5 }],
    ['iwc-iw328201', 'IWC', "Pilot's Watch Mark XX", 'IW328201', 'Pilot', A, '32111', 40, 100, { mostrador: '#141519', indices: 'arabicos', ponteiros: 'espada', corPonteiros: 'branco', data: '3', ...couro() }],
    ['longines-l37814566', 'Longines', 'HydroConquest', 'L3.781.4.56.6', 'Diver', A, 'L888', 41, 300, merg({ mostrador: '#17181c', textura: 'raiado' }), { espessura: 12 }],
    ['longines-l37814966', 'Longines', 'HydroConquest', 'L3.781.4.96.6', 'Diver', A, 'L888', 41, 300, merg({ mostrador: '#1b3a86', textura: 'raiado', corBisel: '#1b3a86' }), { espessura: 12 }],
    ['nomos-tangente38', 'Nomos', 'Tangente 38', '164', 'Dress', C, 'Alpha', 37.5, 30, { mostrador: '#f4f4f1', indices: 'arabicos', ponteiros: 'bastao', corPonteiros: 'azul', submostradores: 1, ...couro() }],
    ['omega-speedmaster-3861', 'Omega', 'Speedmaster Moonwatch', '310.30.42.50.01.001', 'Cronógrafo', C, '3861', 42, 50, { bisel: 'taquimetro', mostrador: '#17181c', submostradores: 3, ponteiros: 'bastao', corPonteiros: 'branco', indices: 'fino' }, { ano: 2021, lug: 20 }],
    ['omega-seamaster-azul', 'Omega', 'Seamaster Diver 300M', '210.30.42.20.03.001', 'Diver', A, '8800', 42, 300, merg({ mostrador: '#17377f', textura: 'ondas', corBisel: '#17377f', data: '6' }), { lug: 20, espessura: 13.6 }],
    ['omega-seamaster-preto', 'Omega', 'Seamaster Diver 300M', '210.30.42.20.01.001', 'Diver', A, '8800', 42, 300, merg({ mostrador: '#17181c', textura: 'ondas', data: '6' }), { lug: 20, espessura: 13.6 }],
    ['orient-kamasu-preto', 'Orient', 'Kamasu (Mako III)', 'RA-AA0001B', 'Diver', A, 'F6922', 41.8, 200, merg({ data: '3dia' }), { lug: 22, espessura: 12.8 }],
    ['orient-kamasu-azul', 'Orient', 'Kamasu (Mako III)', 'RA-AA0002L', 'Diver', A, 'F6922', 41.8, 200, merg({ mostrador: '#17357c', textura: 'raiado', corBisel: '#142a5c', data: '3dia' }), { lug: 22, espessura: 12.8 }],
    ['orient-kamasu-verde', 'Orient', 'Kamasu (Mako III)', 'RA-AA0004E', 'Diver', A, 'F6922', 41.8, 200, merg({ mostrador: '#1d4a3a', textura: 'raiado', corBisel: '#173a2e', data: '3dia' }), { lug: 22, espessura: 12.8 }],
    ['orient-bambino38', 'Orient', 'Bambino 38', 'RA-AC0M03S', 'Dress', A, 'F6724', 38.4, 30, { mostrador: '#f3f2ec', indices: 'fino', ponteiros: 'dauphine', data: '3', ...couro() }],
    ['rolex-124060', 'Rolex', 'Submariner', '124060', 'Diver', A, '3230', 41, 300, merg({ data: 'nao' }), { ano: 2020 }],
    ['rolex-126610ln', 'Rolex', 'Submariner Date', '126610LN', 'Diver', A, '3235', 41, 300, merg(), { ano: 2020 }],
    ['rolex-124270', 'Rolex', 'Explorer', '124270', 'Outro', A, '3230', 36, 100, { mostrador: '#17181c', indices: '369', ponteiros: 'esporte' }, { ano: 2021, lug: 19 }],
    ['rolex-126500ln', 'Rolex', 'Cosmograph Daytona (branco)', '126500LN', 'Cronógrafo', A, '4131', 40, 100, { bisel: 'taquimetro', mostrador: '#f4f4f1', submostradores: 3, corSub: '#f4f4f1', ponteiros: 'bastao' }, { ano: 2023 }],
    ['rolex-126710blro', 'Rolex', 'GMT-Master II', '126710BLRO', 'GMT', A, '3285', 40, 100, merg({ bisel: 'gmt', corBisel: '#1f3f8f', corBisel2: '#a81f2a', pulseira: 'aco5' }), { ano: 2018 }],
    ['rolex-126234', 'Rolex', 'Datejust 36', '126234', 'Dress', A, '3235', 36, 100, { bisel: 'canelado', mostrador: '#1b3a86', textura: 'raiado', data: '3', pulseira: 'aco5' }],
    ['seiko-skx007', 'Seiko', 'SKX007', 'SKX007', 'Diver', A, '7S26', 42.5, 200, merg({ data: '3dia', ...bor() }), { ano: 1996, lug: 22 }],
    ['seiko-srpd55', 'Seiko', '5 Sports', 'SRPD55', 'Diver', A, '4R36', 42.5, 100, merg({ data: '3dia' }), { ano: 2019, lug: 22 }],
    ['seiko-srpe55', 'Seiko', '5 Sports 40 mm', 'SRPE55', 'Outro', A, '4R36', 40, 100, { mostrador: '#17181c', textura: 'raiado', indices: 'bastao', ponteiros: 'esporte', data: '3dia' }, { lug: 20, espessura: 11.5 }],
    ['seiko-ssk001', 'Seiko', '5 Sports GMT', 'SSK001', 'GMT', A, '4R34', 42.5, 100, merg({ bisel: 'gmt', corBisel: '#17181c', corBisel2: '#6d7178', pulseira: 'aco5' }), { ano: 2022, espessura: 13.6 }],
    ['seiko-ssk003', 'Seiko', '5 Sports GMT', 'SSK003', 'GMT', A, '4R34', 42.5, 100, merg({ bisel: 'gmt', mostrador: '#17357c', corBisel: '#17181c', corBisel2: '#1f3f8f', pulseira: 'aco5' }), { ano: 2022, espessura: 13.6 }],
    ['seiko-snk809', 'Seiko', '5 Militar', 'SNK809', 'Outro', A, '7S26', 37, 30, { mostrador: '#17181c', indices: 'campo', ponteiros: 'espada', corPonteiros: 'branco', corSegundos: '#d8321f', data: '3dia', pulseira: 'nylon', corPulseira: '#1c1d21', corPulseira2: '#1c1d21' }],
    ['seiko-srpb41', 'Seiko', 'Presage Cocktail Time', 'SRPB41', 'Dress', A, '4R35', 40.5, 50, { mostrador: '#1d4488', textura: 'raiado', indices: 'fino', ponteiros: 'dauphine', data: '3' }, { ano: 2017, lug: 20, espessura: 11.8 }],
    ['seiko-srpb43', 'Seiko', 'Presage Cocktail Time', 'SRPB43', 'Dress', A, '4R35', 40.5, 50, { mostrador: '#c3d3dd', textura: 'raiado', indices: 'fino', ponteiros: 'dauphine', corSegundos: '#2a55d8', data: '3', ...couro() }, { ano: 2017, lug: 20, espessura: 11.8 }],
    ['seiko-spb143', 'Seiko', 'Prospex Diver 1965', 'SPB143', 'Diver', A, '6R35', 40.5, 200, merg({ mostrador: '#3c3a3a', textura: 'raiado', corBisel: '#2b2a2b', indices: 'bastao' })],
    ['seiko-spb121', 'Seiko', 'Prospex Alpinist', 'SPB121', 'Outro', A, '6R35', 39.5, 200, { mostrador: '#1f4b34', textura: 'raiado', indices: 'arabicos', corMarcas: '#e6cf94', corPonteiros: 'ouro', ponteiros: 'folha', data: '3', ...couro('#4a2c1a') }],
    ['swatch-moonswatch', 'Swatch', 'MoonSwatch Mission to the Moon', 'SO33M100', 'Cronógrafo', Q, '', 42, 30, { bisel: 'taquimetro', caixa: 'resina', corCaixa: '#5b5d61', mostrador: '#1d1e22', submostradores: 3, corPonteiros: 'branco', indices: 'fino', pulseira: 'nylon', corPulseira: '#1c1d21', corPulseira2: '#1c1d21' }, { ano: 2022 }],
    ['tag-monaco', 'TAG Heuer', 'Monaco Calibre 11', 'CAW211P.FC6356', 'Cronógrafo', A, 'Calibre 11', 39, 100, { forma: 'quadrado', mostrador: '#1c3f87', submostradores: 2, corSub: '#ececea', data: '6', corSegundos: '#d8321f', ...couro() }],
    ['tissot-prx-azul', 'Tissot', 'PRX Powermatic 80', 'T137.407.11.041.00', 'Bracelete Integrado', A, 'Powermatic 80', 40, 100, { forma: 'tonneau', mostrador: '#1b3a78', textura: 'quadriculado', data: '3' }],
    ['tissot-prx-preto', 'Tissot', 'PRX Powermatic 80', 'T137.407.11.051.00', 'Bracelete Integrado', A, 'Powermatic 80', 40, 100, { forma: 'tonneau', mostrador: '#1b1c20', textura: 'quadriculado', data: '3' }],
    ['tudor-bb58-preto', 'Tudor', 'Black Bay 58', 'M79030N-0001', 'Diver', A, 'MT5402', 39, 200, merg({ data: 'nao', corPonteiros: 'ouro' }), { ano: 2018 }],
    ['tudor-bb58-azul', 'Tudor', 'Black Bay 58', 'M79030B-0001', 'Diver', A, 'MT5402', 39, 200, merg({ mostrador: '#1b2f57', corBisel: '#1b2f57', data: 'nao' }), { ano: 2020 }],
    ['tudor-pelagos39', 'Tudor', 'Pelagos 39', 'M25407N-0001', 'Diver', A, 'MT5400', 39, 200, merg({ caixa: 'titanio', textura: 'raiado', data: 'nao', indices: 'bastao' }), { ano: 2022 }]
  ];
  window.CATALOGO = L.map(([id, marca, nome, referencia, estilo, movimento, calibre, diametro, resistencia, render, x]) => ({ id, marca, nome, referencia, estilo, movimento, calibre, diametro, resistencia, render, ...x, fixo: true }));
  window.ESTILOS = ['Dress', 'Diver', 'Cronógrafo', 'GMT', 'Pilot', 'Digital', 'Bracelete Integrado', 'Smart', 'Outro'];
  /* categorias pessoais: cada um marca nas próprias peças */
  window.PESSOAIS = { daily: ['Daily', 'o relógio de todo dia'], gada: ['GADA', 'vai a qualquer lugar, serve para qualquer ocasião'] };
  /* nomes antigos que ainda existam em modelos cadastrados */
  window.estiloAtual = e => ({ Social: 'Dress', Mergulho: 'Diver', Aviador: 'Pilot', Smartwatch: 'Smart', Casual: 'Outro', Campo: 'Outro', Esportivo: 'Outro' })[e] || (window.ESTILOS.includes(e) ? e : 'Outro');
  window.MOVIMENTOS = [A, C, Q, S, 'Anadigi', 'Spring Drive', 'Smartwatch', 'Outro']
    .concat([]);
  /* relógio próprio da casa, usado na abertura do site */
})();
