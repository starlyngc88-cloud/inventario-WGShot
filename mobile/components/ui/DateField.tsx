import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';

import { fmtDate, parseDateString, toDateString } from '@/lib/format';

interface DateFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  minimumDate?: string;
  modalTitle?: string;
}

export function DateField({ label, value, onChange, minimumDate, modalTitle }: DateFieldProps) {
  const [visible, setVisible] = useState(false);
  const [pendingDate, setPendingDate] = useState(new Date());

  const minimum = minimumDate ? parseDateString(minimumDate) : undefined;

  const open = () => {
    const current = parseDateString(value);
    setPendingDate(minimum && current < minimum ? minimum : current);
    setVisible(true);
  };

  const onDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setVisible(false);
      if (event.type === 'set' && selected) onChange(toDateString(selected));
      return;
    }
    if (selected) setPendingDate(selected);
  };

  const confirm = () => {
    onChange(toDateString(pendingDate));
    setVisible(false);
  };

  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-stone-700">{label}</Text>
      <Pressable
        onPress={open}
        className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 flex-row items-center justify-between">
        <Text className="text-base text-stone-900">{fmtDate(value)}</Text>
        <CalendarDays size={18} color="#a8a29e" />
      </Pressable>
      {Platform.OS === 'android' && visible ? (
        <DateTimePicker
          value={pendingDate}
          mode="date"
          display="calendar"
          minimumDate={minimum}
          onChange={onDateChange}
        />
      ) : null}
      <Modal
        visible={Platform.OS === 'ios' && visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-3xl bg-white px-4 pt-4 pb-8">
            <View className="mb-2 flex-row items-center justify-between">
              <Pressable onPress={() => setVisible(false)}>
                <Text className="text-sm font-medium text-stone-500">Cancelar</Text>
              </Pressable>
              <Text className="text-base font-semibold text-stone-900">{modalTitle ?? label}</Text>
              <Pressable onPress={confirm}>
                <Text className="text-sm font-semibold text-amber-700">Listo</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={pendingDate}
              mode="date"
              display="spinner"
              minimumDate={minimum}
              onChange={onDateChange}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
