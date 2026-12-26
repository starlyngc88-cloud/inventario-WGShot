import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import {
  PERIOD_OPTIONS,
  customPeriod,
  isCurrentPeriod,
  periodForPreset,
  periodLabel,
  shiftPeriod,
  type Period,
  type PeriodPreset,
} from '@/lib/period';

import { Badge } from './Badge';
import { Button } from './Button';
import { DateField } from './DateField';

interface PeriodFilterProps {
  value: Period;
  onChange: (period: Period) => void;
}

export function PeriodFilter({ value, onChange }: PeriodFilterProps) {
  const [customVisible, setCustomVisible] = useState(false);
  const [draftFrom, setDraftFrom] = useState(value.from);
  const [draftTo, setDraftTo] = useState(value.to);
  const [error, setError] = useState('');

  const selectPreset = (preset: PeriodPreset) => {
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
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerClassName="px-5 gap-2">
        {PERIOD_OPTIONS.map((option) => {
          const selected = value.preset === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => selectPreset(option.value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              className={`px-3 py-1.5 rounded-full border ${
                selected ? 'bg-amber-600 border-amber-600' : 'bg-white border-slate-200'
              }`}>
              <Text className={`text-xs font-medium ${selected ? 'text-white' : 'text-stone-600'}`}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View className="px-5 mt-2 flex-row items-center justify-between">
        <Pressable
          onPress={() => canShift && onChange(shiftPeriod(value, -1))}
          disabled={!canShift}
          accessibilityLabel="Período anterior"
          className={`w-10 h-10 items-center justify-center rounded-xl bg-white border border-slate-200 ${canShift ? '' : 'opacity-30'}`}>
          <ChevronLeft size={20} color="#1c1917" />
        </Pressable>
        <View className="items-center flex-1 px-2">
          <Text className="text-base font-bold text-stone-900" numberOfLines={1}>
            {periodLabel(value)}
          </Text>
          {isCurrentPeriod(value) ? <Badge label="Actual" tone="amber" /> : null}
        </View>
        <Pressable
          onPress={() => canShift && onChange(shiftPeriod(value, 1))}
          disabled={!canShift}
          accessibilityLabel="Período siguiente"
          className={`w-10 h-10 items-center justify-center rounded-xl bg-white border border-slate-200 ${canShift ? '' : 'opacity-30'}`}>
          <ChevronRight size={20} color="#1c1917" />
        </Pressable>
      </View>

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
