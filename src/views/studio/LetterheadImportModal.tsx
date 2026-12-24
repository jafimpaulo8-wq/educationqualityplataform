import React, { useRef, useState } from 'react';
import { Upload, X, Image as ImageIcon, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { DocumentBackground, DocumentSide, StudioLetterheadMetadata } from '../../types/studio';

interface LetterheadImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  side: DocumentSide;
  currentBackground: DocumentBackground;
  uploadedBy: string;
  onApply: (updates: Partial<DocumentBackground>, metadata?: StudioLetterheadMetadata) => void;
}

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB

export const LetterheadImportModal: React.FC<LetterheadImportModalProps> = ({
  isOpen,
  onClose,
  side,
  currentBackground,
  uploadedBy,
  onApply
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(currentBackground.imageUrl);
  const [opacity, setOpacity] = useState<number>(currentBackground.imageOpacity ?? 1);
  const [imageFit, setImageFit] = useState<'contain' | 'cover' | 'fill'>(currentBackground.imageFit || 'fill');
  const [margins, setMargins] = useState({
    top: currentBackground.marginTopMm ?? 12,
    right: currentBackground.marginRightMm ?? 12,
    bottom: currentBackground.marginBottomMm ?? 12,
    left: currentBackground.marginLeftMm ?? 12
  });
  const [metadata, setMetadata] = useState<StudioLetterheadMetadata | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Formato inválido. Carregue uma imagem PNG, JPG ou WebP do papel timbrado.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError('Ficheiro demasiado grande. O limite é 4 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : undefined;
      if (!result) {
        setError('Não foi possível ler a imagem selecionada.');
        return;
      }
      setPreviewUrl(result);
      setMetadata({
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
        uploadedBy,
        side
      });
    };
    reader.onerror = () => setError('Erro ao carregar o ficheiro de papel timbrado.');
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    onApply(
      {
        imageUrl: previewUrl,
        imageOpacity: opacity,
        imageFit,
        marginTopMm: margins.top,
        marginRightMm: margins.right,
        marginBottomMm: margins.bottom,
        marginLeftMm: margins.left
      },
      metadata
    );
    onClose();
  };

  const handleRemove = () => {
    setPreviewUrl(undefined);
    setMetadata(undefined);
    onApply({ imageUrl: undefined });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-slate-900">
              Importar Papel Timbrado / Fundo ({side === 'frente' ? 'Frente' : 'Verso'})
            </h2>
            <p className="text-[11px] text-slate-500">
              Aceita PNG, JPG ou WebP até 4 MB. As alterações ficam isoladas nesta instituição.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-sky-500 rounded-xl p-4 text-center cursor-pointer transition-colors bg-slate-50"
          >
            {previewUrl ? (
              <div className="space-y-2">
                <img
                  src={previewUrl}
                  alt="Pré-visualização do papel timbrado"
                  className="max-h-44 mx-auto rounded-lg border border-slate-200 object-contain"
                  style={{ opacity }}
                />
                <p className="text-[11px] font-semibold text-sky-700">
                  Clique para substituir a imagem ({metadata?.fileName || 'papel timbrado atual'})
                </p>
              </div>
            ) : (
              <div className="py-6 space-y-2">
                <Upload className="w-7 h-7 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-700">
                  Selecionar papel timbrado ou modelo próprio da instituição
                </p>
                <p className="text-[11px] text-slate-500">PNG, JPG ou WebP (máx. 4 MB)</p>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="text-[11px] font-semibold text-slate-700 space-y-1">
              <span>Ajuste da Imagem</span>
              <select
                value={imageFit}
                onChange={e => setImageFit(e.target.value as 'contain' | 'cover' | 'fill')}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="fill">Preencher página (100%)</option>
                <option value="cover">Cobrir mantendo proporção</option>
                <option value="contain">Conter sem recortar</option>
              </select>
            </label>

            <label className="text-[11px] font-semibold text-slate-700 space-y-1">
              <span>Opacidade ({Math.round(opacity * 100)}%)</span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={opacity}
                onChange={e => setOpacity(Number(e.target.value))}
                className="w-full mt-2"
              />
            </label>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
              Margens seguras de referência (mm)
            </p>
            <div className="grid grid-cols-4 gap-2">
              {(['top', 'right', 'bottom', 'left'] as const).map(key => (
                <label key={key} className="text-[10px] text-slate-500 space-y-1 uppercase">
                  <span>{key === 'top' ? 'Topo' : key === 'right' ? 'Dir.' : key === 'bottom' ? 'Base' : 'Esq.'}</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={margins[key]}
                    onChange={e => setMargins(prev => ({ ...prev, [key]: Number(e.target.value) || 0 }))}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-800"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
          <div>
            {currentBackground.imageUrl && (
              <button
                onClick={handleRemove}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 px-2.5 py-1.5 rounded-lg hover:bg-rose-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remover fundo
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={!previewUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-40 rounded-lg"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Aplicar Papel Timbrado
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
