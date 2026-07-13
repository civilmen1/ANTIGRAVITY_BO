import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export const generateAndSharePDF = async (movimientoInfo, qrDataUrl) => {
  const { tipo, obraOrigen, obraDestino, fecha, propietario, items, firma } = movimientoInfo;
  
  // HTML Template for Proforma
  const htmlContent = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Comprobante de ${tipo}</title>
      <style>
        body { font-family: 'Helvetica', 'Arial', sans-serif; padding: 20px; color: #333; }
        .header { text-align: center; border-bottom: 2px solid #007CC7; padding-bottom: 10px; margin-bottom: 20px; }
        .title { color: #007CC7; font-size: 24px; text-transform: uppercase; margin: 0; }
        .subtitle { color: #555; font-size: 14px; margin-top: 5px; }
        .info-table { width: 100%; margin-bottom: 20px; border-collapse: collapse; }
        .info-table td { padding: 5px; }
        .info-table td:first-child { font-weight: bold; width: 120px; }
        .items-table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
        .items-table th, .items-table td { border: 1px solid #ccc; padding: 10px; text-align: left; }
        .items-table th { background-color: #f4f4f4; }
        .footer { text-align: center; margin-top: 50px; }
        .qr-code { width: 150px; height: 150px; margin-top: 10px; }
        .signature-text { font-size: 12px; color: #777; margin-top: 5px; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1 class="title">Comprobante de ${tipo}</h1>
        <p class="subtitle">Gestión de Inventarios - Fraba</p>
      </div>
      
      <table class="info-table">
        <tr><td>Propietario:</td><td>${propietario.nombre}</td></tr>
        <tr><td>Obra Origen:</td><td>${obraOrigen}</td></tr>
        <tr><td>Obra Destino:</td><td>${obraDestino}</td></tr>
        <tr><td>Fecha:</td><td>${fecha}</td></tr>
      </table>
      
      <h3>Detalle de Materiales</h3>
      <table class="items-table">
        <thead>
          <tr>
            <th>Descripción</th>
            <th>Unidad</th>
            <th>Cantidad</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(item => `
            <tr>
              <td>${item.descripcion}</td>
              <td>${item.unidad}</td>
              <td>${item.cantidad}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      
      <div class="footer">
        <p><strong>Firma Digital del Responsable</strong></p>
        ${qrDataUrl ? `<img src="data:image/jpeg;base64,${qrDataUrl}" class="qr-code" />` : ''}
        <p class="signature-text">Ref: ${firma}</p>
        <p class="signature-text">Documento generado automáticamente</p>
      </div>
    </body>
    </html>
  `;

  try {
    const { uri } = await Print.printToFileAsync({ html: htmlContent });
    console.log('PDF generado en:', uri);
    
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Compartir Comprobante',
        UTI: 'com.adobe.pdf'
      });
    } else {
      alert('La opción de compartir no está disponible en este dispositivo');
    }
  } catch (error) {
    console.error('Error generando PDF:', error);
    alert('No se pudo generar el documento PDF.');
  }
};
