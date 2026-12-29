import { Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import {
  PERIOD_NAMES,
  PERIOD_OPTIONS,
  customPeriod,
  isCurrentPeriod,
  periodForPreset,
  periodLabel,
  shiftPeriod,
  type Period,
  type PeriodPreset,
} from '@/lib/period';

import { Button } from './Button';
import { DateField } from './DateField';

interface PeriodFilterProps {
  value: Period;
  onChange: (period: Period) => void;
}

export function PeriodFilter({ value, onChange }: PeriodFilterProps) {
  const [customVisible, setCustomVisible] = useState(false);
  const [presetOpen, setPresetOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(value.from);
  const [draftTo, setDraftTo] = useState(value.to);
  const [error, setError] = useState('');

  const selectPreset = (preset: PeriodPreset) => {
    setPresetOpen(false);
    if (preset === 'custom') {
      setDraftFrom(value.from);
      setDraftTo(value.to);
      setError('');
      setCustomVisible(true);
      return;
    }
    onChange(periodForPreset(preset, value));
  };

  const applyCustom = () => {
    if (!draftFrom || !draftTo) {
      setError('Selecciona ambas fechas');
      return;
    }
    if (draftFrom > draftTo) {
      setError('La fecha inicial no puede ser posterior a la final');
      return;
    }
    setCustomVisible(false);
    setError('');
    onChange(customPeriod(draftFrom, draftTo));
  };

  const closeCustom = () => {
    setCustomVisible(false);
    setError('');
  };

  const canShift = value.preset !== 'custom';

  return (
    <View className="px-4">
      <View className="flex-row items-center rounded-2xl bg-white border border-slate-200 px-1 py-1">
        <Pressable
          onPress={() => canShift && onChange(shiftPeriod(value, -1))}
          disabled={!canShift}
          accessibilityLabel="Período anterior"
          className={`w-9 h-9 items-center justify-center rounded-xl ${canShift ? 'active:bg-stone-100' : 'opacity-30'}`}>
          <ChevronLeft size={18} color="#57534e" />
        </Pressable>

        <Pressable
          onPress={() => setPresetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Cambiar período"
          className="flex-1 items-center px-2 py-1">
          <View className="flex-row items-center gap-1">
            <Text className="text-sm font-bold text-stone-900" numberOfLines={1}>
              {periodLabel(value)}
            </Text>
            <ChevronDown size={14} color="#78716c" />
          </View>
          <Text className="text-[10px] font-medium text-stone-400">
            {isCurrentPeriod(value) ? 'Período actual' : PERIOD_NAMES[value.preset]}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => canShift && onChange(shiftPeriod(value, 1))}
          disabled={!canShift}
          accessibilityLabel="Período siguiente"
          className={`w-9 h-9 items-center justify-center rounded-xl ${canShift ? 'active:bg-stone-100' : 'opacity-30'}`}>
          <ChevronRight size={18} color="#57534e" />
        </Pressable>
      </View>

      <Modal visible={presetOpen} transparent animationType="fade" onRequestClose={() => setPresetOpen(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <Pressable className="flex-1" onPress={() => setPresetOpen(false)} />
          <View className="rounded-t-3xl bg-white px-5 pt-5 pb-8 gap-2">
            <Text className="text-base font-bold text-stone-900">Período</Text>
            <Text className="text-xs text-stone-400 mb-1">Selecciona el rango de fechas</Text>
            {PERIOD_OPTIONS.map((option) => {
              const selected = value.preset === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => selectPreset(option.value)}
                  className={`flex-row items-center justify-between px-4 py-3 rounded-xl border ${
                    selected ? 'bg-amber-50 border-amber-200' : 'bg-stone-50 border-stone-100'
                  }`}>
                  <Text className={`text-sm font-semibold ${selected ? 'text-amber-800' : 'text-stone-700'}`}>
                    {option.label}
                  </Text>
                  {selected ? <Check size={16} color="#b45309" /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      <Modal visible={customVisible} transparent animationType="fade" onRequestClose={closeCustom}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-3xl bg-white px-5 pt-5 pb-8 gap-3">
            <Text className="text-base font-bold text-stone-900">Rango personalizado</Text>
            <DateField label="Desde" value={draftFrom} onChange={setDraftFrom} modalTitle="Desde" />
            <DateField label="Hasta" value={draftTo} onChange={setDraftTo} modalTitle="Hasta" />
            {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Button title="Cancelar" variant="outline" onPress={closeCustom} />
              </View>
              <View className="flex-1">
                <Button title="Aplicar" onPress={applyCustom} />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
