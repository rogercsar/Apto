/**
 * Simula a extração de texto de um arquivo PDF.
 * Em um cenário real, isso usaria uma biblioteca como pdf.js.
 * @param {File} file - O arquivo PDF.
 * @returns {Promise<string>} O texto extraído.
 */
export const extractTextFromPDF = async (file) => {
  console.log('Simulando extração de texto do PDF:', file.name);
  return new Promise((resolve) => {
    setTimeout(() => {
      const mockText = `
        Nome: [Candidato Exemplo]
        Email: [candidato@email.com]
        Telefone: [(11) 99999-8888]

        ---

        Experiência Profissional:
        - Desenvolvedor React na Empresa X (2020 - Presente)
        - Desenvolvedor Frontend na Empresa Y (2018 - 2020)

        Educação:
        - Bacharelado em Ciência da Computação (2014 - 2018)
      `;
      resolve(mockText);
    }, 1000);
  });
};
