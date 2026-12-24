import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { 
  StudioTemplate, 
  StudioElement, 
  DocumentSide, 
  DocumentBackground,
  StudioLetterheadMetadata
} from '../../types/studio';
import { Student } from '../../types';
import { StudioToolbar } from './StudioToolbar';
import { StudioLeftSidebar } from './StudioLeftSidebar';
import { StudioCanvas } from './StudioCanvas';
import { StudioInspector } from './StudioInspector';
import { StudioLayersPanel } from './StudioLayersPanel';
import { StudioTemplateGallery } from './StudioTemplateGallery';
import { StudioVersionHistoryModal } from './StudioVersionHistoryModal';
import { NewTemplateModal } from './NewTemplateModal';
import { LetterheadImportModal } from './LetterheadImportModal';
import { validateStudioTemplateForIssuance } from '../../utils/templateValidator';
import { exportStudioTemplateToPdf } from '../../utils/studioPdfExporter';
import { computeDocumentSha256 } from '../../document-studio/studioEngine';
import { ROLE_DEFINITIONS, toCanonicalRole, Permission } from '../../types/rbac';

export const DocumentStudioView: React.FC = () => {
  const {
    activeInstitution,
    activeRole,
    studioTemplates,
    saveStudioTemplate,
    createStudioTemplate,
    duplicateStudioTemplate,
    toggleActiveStudioTemplate,
    deleteStudioTemplate,
    restoreStudioTemplateVersion,
    createStudioTemplateVersion,
    students,
    courses,
    classes
  } = useApp();

  const { success: toastSuccess, warning: toastWarning, error: toastError } = useToast();

  // Granular RBAC permissions matching AppContext.hasActivePermission
  const hasPermission = (perm: Permission): boolean => {
    const canonical = toCanonicalRole(activeRole);
    if (canonical === 'SUPER_ADMIN') return true;
    return (ROLE_DEFINITIONS[canonical]?.permissions || []).includes(perm);
  };
  const canCreateTemplate = hasPermission('studio.template_create');
  const canEditTemplate = hasPermission('studio.template_edit');
  const canPublishTemplate = hasPermission('studio.template_publish') || canEditTemplate;
  const canArchiveTemplate = hasPermission('studio.template_archive') || canEditTemplate;
  const canImportLetterhead = hasPermission('studio.import_letterhead') && canEditTemplate;
  const canExportPdf = hasPermission('studio.issue_document') || hasPermission('studio.reprint_copy') || canEditTemplate;

  // Navigation state within Studio:
  // 'gallery' -> list and manage templates
  // 'editor'  -> professional graphic design mode
  const [viewMode, setViewMode] = useState<'gallery' | 'editor'>('gallery');

  // Currently opened template in editor
  const [activeTemplate, setActiveTemplate] = useState<StudioTemplate | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // Editor interaction state
  const [currentSide, setCurrentSide] = useState<DocumentSide>('frente');
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(100);
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(false);
  const [previewStudent, setPreviewStudent] = useState<Student | null>(null);

  // Modals state
  const [isVersionModalOpen, setIsVersionModalOpen] = useState(false);
  const [isNewTemplateModalOpen, setIsNewTemplateModalOpen] = useState(false);
  const [isLetterheadModalOpen, setIsLetterheadModalOpen] = useState(false);
  const [historyTargetTemplate, setHistoryTargetTemplate] = useState<StudioTemplate | null>(null);

  // Strict multi-tenant sync: clear student preview, modals & editor when switching institution
  useEffect(() => {
    setPreviewStudent(null);
    setActiveTemplate(null);
    setIsDirty(false);
    setSelectedElementId(null);
    setHistoryTargetTemplate(null);
    setIsVersionModalOpen(false);
    setIsNewTemplateModalOpen(false);
    setIsLetterheadModalOpen(false);
    setIsPreviewMode(false);
    setViewMode('gallery');
  }, [activeInstitution.id]);

  // Open a template in the graphic editor
  const handleOpenEditor = (template: StudioTemplate) => {
    setActiveTemplate(template);
    setIsDirty(false);
    setCurrentSide('frente');
    setSelectedElementId(null);
    setViewMode('editor');
  };

  // Close editor and return to catalog (only auto-save owned templates with unsaved changes)
  const handleBackToGallery = () => {
    if (activeTemplate && isDirty) {
      const isGlobal = Boolean(
        activeTemplate.isSystemDefault ||
        activeTemplate.origin === 'system' ||
        !activeTemplate.institutionId
      );
      if (!isGlobal && (canEditTemplate || canCreateTemplate)) {
        saveStudioTemplate(activeTemplate);
      }
    }
    setViewMode('gallery');
    setActiveTemplate(null);
    setIsDirty(false);
  };

  // Switch between Frente and Verso
  const handleSwitchSide = (side: DocumentSide) => {
    setCurrentSide(side);
    setSelectedElementId(null);
  };

  // Get active elements according to side
  const currentElements = activeTemplate
    ? currentSide === 'frente'
      ? activeTemplate.frenteElements
      : activeTemplate.versoElements
    : [];

  const currentBackground = activeTemplate
    ? currentSide === 'frente'
      ? activeTemplate.backgroundFrente
      : activeTemplate.backgroundVerso
    : {
        color: '#FFFFFF',
        pattern: 'guilloche' as const,
        borderColor: '#B45309',
        borderWidth: 6,
        borderStyle: 'ornamental_cantos' as const
      };

  // Update elements list in activeTemplate
  const setElementsForCurrentSide = (
    updater: (prev: StudioElement[]) => StudioElement[]
  ) => {
    if (!activeTemplate) return;

    setIsDirty(true);
    setActiveTemplate(prev => {
      if (!prev) return null;
      if (currentSide === 'frente') {
        return {
          ...prev,
          frenteElements: updater(prev.frenteElements)
        };
      } else {
        return {
          ...prev,
          versoElements: updater(prev.versoElements)
        };
      }
    });
  };

  // Add element from sidebar
  const handleAddElement = (newElement: StudioElement | Omit<StudioElement, 'id'>) => {
    const elementId = (newElement as any).id || `el-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const elementWithSide: StudioElement = {
      ...newElement,
      id: elementId,
      side: currentSide
    };

    setElementsForCurrentSide(prev => [...prev, elementWithSide]);
    setSelectedElementId(elementId);
  };

  // Update specific element
  const handleUpdateElement = (id: string, updates: Partial<StudioElement>) => {
    setElementsForCurrentSide(prev =>
      prev.map(el => (el.id === id ? { ...el, ...updates } : el))
    );
  };

  // Delete element
  const handleDeleteElement = (id: string) => {
    setElementsForCurrentSide(prev => prev.filter(el => el.id !== id));
    if (selectedElementId === id) {
      setSelectedElementId(null);
    }
  };

  // Duplicate element
  const handleDuplicateElement = (id: string) => {
    const el = currentElements.find(e => e.id === id);
    if (!el) return;

    const duplicated: StudioElement = {
      ...el,
      id: `el-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: `${el.name} (Cópia)`,
      x: Math.min(el.x + 4, 80),
      y: Math.min(el.y + 4, 80),
      zIndex: (el.zIndex || 10) + 1
    };

    setElementsForCurrentSide(prev => [...prev, duplicated]);
    setSelectedElementId(duplicated.id);
  };

  // Update document background
  const handleUpdateBackground = (updates: Partial<DocumentBackground>) => {
    if (!activeTemplate) return;

    setIsDirty(true);
    setActiveTemplate(prev => {
      if (!prev) return null;
      if (currentSide === 'frente') {
        return {
          ...prev,
          backgroundFrente: { ...prev.backgroundFrente, ...updates }
        };
      } else {
        return {
          ...prev,
          backgroundVerso: { ...prev.backgroundVerso, ...updates }
        };
      }
    });
  };

  // Save current template state (immediately updates editor with forked/saved version)
  const handleSaveActiveTemplate = () => {
    if (!activeTemplate) return;
    const saved = saveStudioTemplate(activeTemplate);
    if (saved) {
      setActiveTemplate(saved);
      setIsDirty(false);
    } else {
      toastError('Gravação Bloqueada', 'Sem permissão ou instituição inválida para guardar este modelo.');
    }
  };

  // Duplicate safely with RBAC error handling
  const handleDuplicateTemplate = (templateId: string, openInEditor = false) => {
    try {
      const clone = duplicateStudioTemplate(templateId);
      if (openInEditor) {
        setActiveTemplate(clone);
        setIsDirty(false);
      }
    } catch (err: any) {
      toastError('Duplicação Bloqueada', err?.message || 'Não foi possível duplicar o modelo.');
    }
  };

  // Restore previous version (immediately updates editor with returned template)
  const handleRestoreVersion = (versionNumber: string) => {
    const targetId = historyTargetTemplate?.id || activeTemplate?.id;
    if (!targetId) return;

    const updated = restoreStudioTemplateVersion(targetId, versionNumber);
    if (updated) {
      if (activeTemplate && activeTemplate.id === targetId) {
        setActiveTemplate(updated);
        setIsDirty(false);
      }
      setHistoryTargetTemplate(updated);
      setIsVersionModalOpen(false);
    } else {
      toastError('Restauro Bloqueado', 'Não foi possível restaurar esta versão. Verifique permissões e propriedade do modelo.');
    }
  };

  // Create new version milestone (immediately updates editor with returned template)
  const handleCreateNewVersion = (versionNumber: string, notes: string) => {
    const targetId = historyTargetTemplate?.id || activeTemplate?.id;
    if (!targetId) return;

    let effectiveId = targetId;
    if (activeTemplate && activeTemplate.id === targetId && isDirty) {
      const saved = saveStudioTemplate(activeTemplate);
      if (!saved) {
        toastError('Versão Bloqueada', 'Guarde ou duplique o modelo antes de criar uma nova versão.');
        return;
      }
      effectiveId = saved.id;
      setActiveTemplate(saved);
      setIsDirty(false);
    }

    const updated = createStudioTemplateVersion(effectiveId, versionNumber, notes);
    if (updated) {
      setActiveTemplate(updated);
      setHistoryTargetTemplate(updated);
      setIsDirty(false);
    } else {
      toastError('Versão Bloqueada', 'Não foi possível criar uma nova versão para este modelo.');
    }
  };

  // Print document
  const handlePrint = () => {
    window.print();
  };

  // Export real PDF with field validation, draft watermark flag, and SHA-256 digest
  const handleExportPdf = async () => {
    if (!activeTemplate) return;
    if (!canExportPdf) {
      toastError('Sem Permissão', 'O seu perfil não tem autorização para exportar PDFs no Document Studio.');
      return;
    }
    const targetCourse = courses.find(c => c.id === previewStudent?.courseId);
    const targetClass = classes.find(cl => cl.id === previewStudent?.classGroupId);
    const context = {
      student: previewStudent,
      institution: activeInstitution,
      course: targetCourse,
      classGroup: targetClass
    };

    const validation = validateStudioTemplateForIssuance(activeTemplate, context);
    const isDraftPreview = !validation.canIssueOfficially;
    if (isDraftPreview) {
      toastWarning(
        'Pré-visualização em Rascunho',
        validation.warnings.slice(0, 3).join(' • ') || 'Selecione um formando com dados reais completos.'
      );
    }

    try {
      const digest = await computeDocumentSha256(
        `${activeInstitution.id}|${previewStudent?.id || 'draft'}|${activeTemplate.id}|${activeTemplate.version}|${new Date().toISOString()}`
      );
      await exportStudioTemplateToPdf({
        template: activeTemplate,
        context,
        integrityHash: digest,
        isDraftPreview,
        fileName: `${activeTemplate.name}_${previewStudent?.fullName || 'rascunho'}`
      });
      toastSuccess(
        isDraftPreview ? 'Rascunho PDF Exportado' : 'PDF Exportado',
        isDraftPreview
          ? 'Ficheiro gerado com marca de rascunho não oficial e hash SHA-256 (local).'
          : 'Ficheiro PDF gerado com dimensões reais e selo SHA-256.'
      );
    } catch (err: any) {
      toastError('Falha ao Exportar PDF', err?.message || 'Não foi possível gerar o PDF.');
    }
  };

  const handleApplyLetterhead = (
    updates: Partial<DocumentBackground>,
    metadata?: StudioLetterheadMetadata
  ) => {
    handleUpdateBackground(updates);
    if (metadata && activeTemplate) {
      setIsDirty(true);
      setActiveTemplate(prev =>
        prev
          ? {
              ...prev,
              origin: 'imported',
              letterheadMetadata: [
                metadata,
                ...(prev.letterheadMetadata || []).filter(m => m.side !== metadata.side)
              ]
            }
          : null
      );
    }
  };

  // Selected element reference
  const selectedElement = currentElements.find(el => el.id === selectedElementId) || null;

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col bg-slate-100 overflow-hidden select-none">
      {viewMode === 'gallery' ? (
        /* ======================================================== */
        /* GALLERY / REPOSITÓRIO DE MODELOS OFICIAIS                */
        /* ======================================================== */
        <StudioTemplateGallery
          templates={studioTemplates}
          activeInstitution={activeInstitution}
          onSelectTemplate={handleOpenEditor}
          onNewTemplate={() => {
            if (canCreateTemplate) setIsNewTemplateModalOpen(true);
          }}
          onDuplicateTemplate={(id) => handleDuplicateTemplate(id, false)}
          onToggleActiveTemplate={(id) => toggleActiveStudioTemplate(id)}
          onOpenVersionHistory={(tpl) => {
            setHistoryTargetTemplate(tpl);
            setIsVersionModalOpen(true);
          }}
          onDeleteTemplate={(id) => deleteStudioTemplate(id)}
          canCreateTemplate={canCreateTemplate}
          canEditTemplate={canEditTemplate}
          canPublishTemplate={canPublishTemplate}
          canArchiveTemplate={canArchiveTemplate}
        />
      ) : activeTemplate ? (
        /* ======================================================== */
        /* PROFESSIONAL GRAPHIC STUDIO EDITOR                       */
        /* ======================================================== */
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top Studio Toolbar */}
          <StudioToolbar
            template={activeTemplate}
            onBackToGallery={handleBackToGallery}
            currentSide={currentSide}
            onSwitchSide={handleSwitchSide}
            zoom={zoom}
            onZoomChange={setZoom}
            isPreviewMode={isPreviewMode}
            onTogglePreviewMode={() => setIsPreviewMode(!isPreviewMode)}
            students={students}
            selectedStudent={previewStudent}
            onSelectStudent={setPreviewStudent}
            onSaveTemplate={handleSaveActiveTemplate}
            onOpenVersionHistory={() => {
              setHistoryTargetTemplate(activeTemplate);
              setIsVersionModalOpen(true);
            }}
            onDuplicateTemplate={() => handleDuplicateTemplate(activeTemplate.id, true)}
            onToggleActive={() => {
              toggleActiveStudioTemplate(activeTemplate.id);
              const isGlobal = Boolean(
                activeTemplate.isSystemDefault ||
                activeTemplate.origin === 'system' ||
                !activeTemplate.institutionId
              );
              if (!isGlobal && canPublishTemplate) {
                setActiveTemplate(prev => prev ? { ...prev, isActive: !prev.isActive } : null);
              }
            }}
            onPrint={handlePrint}
            onImportLetterhead={() => setIsLetterheadModalOpen(true)}
            onExportPdf={handleExportPdf}
            canCreateTemplate={canCreateTemplate}
            canEditTemplate={canEditTemplate}
            canPublishTemplate={canPublishTemplate}
            canImportLetterhead={canImportLetterhead}
            canExportPdf={canExportPdf}
          />

          {/* Main 3-Column Studio Workspace */}
          <div className="flex-1 flex overflow-hidden">
            {/* Left Column: Component Palette */}
            {!isPreviewMode && (
              <StudioLeftSidebar
                onAddElement={handleAddElement}
                currentSide={currentSide}
              />
            )}

            {/* Center Column: Graphic Canvas Area */}
            <div className="flex-1 flex flex-col bg-slate-200/90 overflow-hidden relative">
              {/* Canvas Viewport */}
              <div className="flex-1 overflow-auto flex items-center justify-center p-6 sm:p-10">
                <StudioCanvas
                  format={activeTemplate.format}
                  side={currentSide}
                  elements={currentElements}
                  background={currentBackground}
                  selectedElementId={selectedElementId}
                  onSelectElement={setSelectedElementId}
                  onUpdateElement={handleUpdateElement}
                  zoom={zoom}
                  isPreviewMode={isPreviewMode}
                  selectedStudent={previewStudent}
                  institution={activeInstitution}
                  course={courses.find(c => c.id === previewStudent?.courseId)}
                  classGroup={classes.find(cl => cl.id === previewStudent?.classGroupId)}
                  onDeleteElement={handleDeleteElement}
                  onDuplicateElement={handleDuplicateElement}
                />
              </div>

              {/* Bottom Strip: Layers Panel */}
              {!isPreviewMode && (
                <StudioLayersPanel
                  elements={currentElements}
                  currentSide={currentSide}
                  selectedElementId={selectedElementId}
                  onSelectElement={setSelectedElementId}
                  onUpdateElement={handleUpdateElement}
                  onDeleteElement={handleDeleteElement}
                  onReorderElements={(reordered) => {
                    setElementsForCurrentSide(() => reordered);
                  }}
                />
              )}
            </div>

            {/* Right Column: Inspector & Properties Panel */}
            {!isPreviewMode && (
              <StudioInspector
                selectedElement={selectedElement}
                onUpdateElement={(id, updates) => {
                  handleUpdateElement(id, updates);
                }}
                onDeleteElement={(id) => {
                  handleDeleteElement(id);
                }}
                onDuplicateElement={(id) => {
                  handleDuplicateElement(id);
                }}
                currentSide={currentSide}
                background={currentBackground}
                onUpdateBackground={handleUpdateBackground}
                format={activeTemplate.format}
                onChangeFormat={(fmt) => {
                  setIsDirty(true);
                  setActiveTemplate(prev => prev ? ({ ...prev, format: fmt }) : null);
                }}
              />
            )}
          </div>
        </div>
      ) : null}

      {/* Version History Modal */}
      {isVersionModalOpen && (historyTargetTemplate || activeTemplate) && (
        <StudioVersionHistoryModal
          isOpen={isVersionModalOpen}
          onClose={() => {
            setIsVersionModalOpen(false);
            setHistoryTargetTemplate(null);
          }}
          template={historyTargetTemplate || activeTemplate!}
          onRestoreVersion={handleRestoreVersion}
          onCreateNewVersion={handleCreateNewVersion}
        />
      )}

      {/* New Template Modal */}
      {isNewTemplateModalOpen && canCreateTemplate && (
        <NewTemplateModal
          isOpen={isNewTemplateModalOpen}
          onClose={() => setIsNewTemplateModalOpen(false)}
          activeInstitutionId={activeInstitution.id}
          onCreate={(templateData) => {
            const created = createStudioTemplate(templateData);
            handleOpenEditor(created);
          }}
        />
      )}

      {/* Letterhead Import Modal */}
      {isLetterheadModalOpen && activeTemplate && canImportLetterhead && (
        <LetterheadImportModal
          isOpen={isLetterheadModalOpen}
          onClose={() => setIsLetterheadModalOpen(false)}
          side={currentSide}
          currentBackground={currentBackground}
          uploadedBy={activeInstitution.name}
          onApply={handleApplyLetterhead}
        />
      )}
    </div>
  );
};
