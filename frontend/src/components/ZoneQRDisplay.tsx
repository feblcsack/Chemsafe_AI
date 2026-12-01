"use client";

import { QRCodeSVG } from "qrcode.react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, Printer, Copy, Info } from "lucide-react";
import { sileo } from "sileo";

/** Escape text before it's written into the print window's HTML. */
const esc = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

interface ZoneQRDisplayProps {
  zoneId: string;
  zoneName: string;
  requiredPpe: string[];
  hazardTypes: string[];
}

export default function ZoneQRDisplay({ zoneId, zoneName, requiredPpe, hazardTypes }: ZoneQRDisplayProps) {

  function handleDownload() {
    const svg = document.getElementById(`qr-${zoneId}`);
    if (!svg || !(svg instanceof SVGElement)) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx?.drawImage(img, 0, 0);

      const pngFile = canvas.toDataURL("image/png");
      const downloadLink = document.createElement("a");
      downloadLink.download = `${zoneName}-qr-code.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };

    img.src = "data:image/svg+xml;base64," + btoa(svgData);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(zoneId);
      sileo.success({ title: "Zone ID copied" });
    } catch {
      sileo.error({ title: "Couldn't copy", description: "Select the ID and copy it manually." });
    }
  }

  function handlePrint() {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>${esc(zoneName)} - QR Code</title>
          <style>
            body { 
              font-family: system-ui, -apple-system, 'Segoe UI', Arial, sans-serif; 
              display: flex; 
              flex-direction: column; 
              align-items: center; 
              padding: 20px;
            }
            .qr-container { 
              text-align: center; 
              border: 2px solid #000; 
              padding: 20px; 
              margin: 20px;
            }
            .zone-info { 
              margin-bottom: 20px; 
            }
            .ppe-list { 
              margin-top: 10px; 
              font-size: 12px;
            }
          </style>
        </head>
        <body>
          <div class="qr-container">
            <div class="zone-info">
              <h1>${esc(zoneName)}</h1>
              <p><strong>Zone ID:</strong> ${esc(zoneId)}</p>
              ${requiredPpe.length > 0 ? `
                <div class="ppe-list">
                  <strong>Required PPE:</strong><br>
                  ${requiredPpe.map(ppe => `• ${esc(ppe.replace(/_/g, ' '))}`).join('<br>')}
                </div>
              ` : ''}
            </div>
            ${document.getElementById(`qr-${zoneId}`)?.outerHTML || ''}
            <p style="margin-top: 15px; font-size: 12px;">
              Workers: Scan this QR code with the ChemSafe app to check into this zone
            </p>
          </div>
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.print();
  }

  return (
    <Card className="glass mx-auto w-full max-w-md border-transparent">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{zoneName}</CardTitle>
        <p className="text-xs text-muted font-mono">{zoneId}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-center p-6 bg-white rounded-md">
          <QRCodeSVG
            id={`qr-${zoneId}`}
            value={zoneId}
            size={200}
            level="M"
            includeMargin={true}
            style={{ maxWidth: "100%", height: "auto" }}
          />
        </div>

        <div className="space-y-3">
          {requiredPpe.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">
                Required PPE
              </p>
              <div className="flex flex-wrap gap-1.5">
                {requiredPpe.map(ppe => (
                  <Badge key={ppe} variant="safe" className="text-xs font-normal capitalize">
                    {ppe.replace(/_/g, ' ')}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {hazardTypes.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">
                Detected hazards
              </p>
              <div className="flex flex-wrap gap-1.5">
                {hazardTypes.map(hazard => (
                  <Badge key={hazard} variant="danger" className="text-xs font-normal">
                    {hazard.replace("GHS_Symbol_", "")}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Button onClick={handleDownload} variant="outline" size="sm">
            <Download size={14} />
            Download
          </Button>
          <Button onClick={handlePrint} variant="outline" size="sm">
            <Printer size={14} />
            Print
          </Button>
          <Button onClick={handleCopy} variant="outline" size="sm">
            <Copy size={14} />
            Copy ID
          </Button>
        </div>

        <div className="flex items-start gap-2 text-xs text-muted p-3 bg-raised rounded-md border border-line">
          <Info size={14} className="flex-shrink-0 mt-0.5" />
          <p>Print and post this QR code at the work location. Workers scan it to check in and start PPE monitoring.</p>
        </div>
      </CardContent>
    </Card>
  );
}
