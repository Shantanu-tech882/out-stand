"use client";

import { useState, useRef, useEffect, ChangeEvent, DragEvent } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  AVATAR_PRESETS,
  isSafeAvatarImageSource,
  saveStoredAvatar,
  removeStoredAvatar,
  type AvatarPreset,
} from "@/lib/avatar-storage";

interface AvatarPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAvatar: string | null;
  userName?: string | null;
  userId?: string | null;
  onAvatarSaved?: (avatar: string | null) => void;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export function AvatarPickerModal({
  isOpen,
  onClose,
  currentAvatar,
  userName,
  userId,
  onAvatarSaved,
}: AvatarPickerModalProps) {
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(currentAvatar);
  const [activeTab, setActiveTab] = useState<"presets" | "upload">("presets");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedAvatar(currentAvatar);
      setUploadError(null);
      // If user currently has an uploaded image, default to upload tab; else presets
      if (currentAvatar?.startsWith("data:") || currentAvatar?.startsWith("http")) {
        setActiveTab("upload");
      } else {
        setActiveTab("presets");
      }
    }
  }, [isOpen, currentAvatar]);

  if (!isOpen) return null;

  const handleFileProcess = (file: File) => {
    setUploadError(null);

    // 1. Validate file size <= 5MB
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setUploadError(
        `File size (${sizeMb}MB) exceeds the 5MB limit. Please upload a file under 5MB.`
      );
      return;
    }

    // 2. Validate renderable raster image content (explicitly block SVG/HTML uploads)
    const normalizedType = (file.type || "").toLowerCase();
    const allowedMimeTypes = new Set([
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
      "image/gif",
      "image/avif",
    ]);
    if (!allowedMimeTypes.has(normalizedType)) {
      setUploadError("Please select a valid raster image file (PNG, JPG, WEBP, GIF, AVIF). SVG files are not permitted.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result && isSafeAvatarImageSource(result)) {
        setSelectedAvatar(result);
        setActiveTab("upload");
      } else {
        setUploadError("Unsupported image encoding. Please choose PNG, JPG, WEBP, GIF, or AVIF.");
      }
    };
    reader.onerror = () => {
      setUploadError("Failed to read the selected file. Please try another image.");
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileProcess(file);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileProcess(file);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      if (selectedAvatar) {
        await saveStoredAvatar(selectedAvatar, userId);
        onAvatarSaved?.(selectedAvatar);
      } else {
        await removeStoredAvatar(userId);
        onAvatarSaved?.(null);
      }
      onClose();
    } catch (err) {
      setUploadError("Failed to save avatar. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetToDefault = () => {
    setSelectedAvatar(null);
    setUploadError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <Card className="w-full max-w-lg bg-card border-border shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Modal Header */}
        <div className="p-5 border-b border-border flex justify-between items-center bg-surface-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-lg">face</span>
            </div>
            <div>
              <h3 className="text-label-lg font-bold text-foreground">
                Profile Avatar
              </h3>
              <p className="text-xs text-muted-foreground">
                Personalize your OUT-STAND presence
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-2 flex items-center justify-center transition-colors"
            aria-label="Close modal"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-6">
          {/* Active Preview */}
          <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-surface-1 border border-border/80">
            <UserAvatar avatar={selectedAvatar} name={userName} size="xl" />
            <div className="text-center sm:text-left flex-1 min-w-0">
              <span className="text-[10px] font-bold text-primary uppercase tracking-wider block mb-0.5">
                Current Preview
              </span>
              <p className="text-foreground font-bold text-sm truncate">
                {userName || "Student"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {selectedAvatar?.startsWith("preset:")
                  ? AVATAR_PRESETS.find((p) => p.id === selectedAvatar)?.name || "Preset Avatar"
                  : selectedAvatar?.startsWith("data:")
                  ? "Custom Uploaded Photo"
                  : "Default Initial Avatar"}
              </p>
            </div>
            {selectedAvatar && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleResetToDefault}
                className="text-xs shrink-0"
              >
                Reset Default
              </Button>
            )}
          </div>

          {/* Tab Navigation */}
          <div className="flex bg-surface-1 p-1 rounded-lg border border-border">
            <button
              type="button"
              onClick={() => setActiveTab("presets")}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 ${
                activeTab === "presets"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="material-symbols-outlined text-sm">palette</span>
              <span>Avatar Presets</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("upload")}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 ${
                activeTab === "upload"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="material-symbols-outlined text-sm">cloud_upload</span>
              <span>Upload from System</span>
            </button>
          </div>

          {/* Tab 1: Presets Gallery */}
          {activeTab === "presets" && (
            <div className="space-y-3">
              <div className="flex justify-between items-center text-xs text-muted-foreground">
                <span>Select a character avatar:</span>
                <span>{AVATAR_PRESETS.length} available</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-64 overflow-y-auto p-1">
                {AVATAR_PRESETS.map((p) => {
                  const isSelected = selectedAvatar === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedAvatar(p.id);
                        setUploadError(null);
                      }}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all text-center group ${
                        isSelected
                          ? "border-primary bg-primary/10 shadow-md ring-2 ring-primary/40"
                          : "border-border/60 hover:border-primary/50 hover:bg-surface-2"
                      }`}
                    >
                      <UserAvatar avatar={p.id} size="md" />
                      <span className="text-[11px] font-semibold text-foreground truncate w-full">
                        {p.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 2: Upload from System */}
          {activeTab === "upload" && (
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                onChange={handleFileInputChange}
                className="hidden"
              />

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
                  isDragging
                    ? "border-primary bg-primary/10 scale-[1.01]"
                    : "border-border hover:border-primary/50 hover:bg-surface-1"
                }`}
              >
                <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-1">
                  <span className="material-symbols-outlined text-2xl">
                    cloud_upload
                  </span>
                </div>
                <div>
                  <p className="text-body-sm font-semibold text-foreground">
                    Click to browse or drag & drop image
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Supports standard raster image formats (PNG, JPG, WEBP, GIF, AVIF)
                  </p>
                  <p className="text-[11px] font-semibold text-primary mt-1">
                    Maximum file size: 5MB
                  </p>
                </div>
              </div>

              {uploadError && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center gap-2">
                  <span className="material-symbols-outlined text-base shrink-0">
                    error
                  </span>
                  <span>{uploadError}</span>
                </div>
              )}

              {selectedAvatar?.startsWith("data:") && (
                <div className="p-3 rounded-lg bg-surface-1 border border-border flex justify-between items-center text-xs">
                  <div className="flex items-center gap-2 truncate">
                    <span className="material-symbols-outlined text-primary text-base">
                      image
                    </span>
                    <span className="text-foreground font-medium truncate">
                      Custom photo ready to apply
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-primary font-semibold hover:underline shrink-0 ml-2"
                  >
                    Change
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-border bg-surface-1 flex justify-between items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
            className="gap-1.5"
          >
            <span className="material-symbols-outlined text-base">check</span>
            <span>{isSaving ? "Saving..." : "Save Avatar"}</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}

