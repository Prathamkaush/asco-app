import { ComponentRef, useRef, useState } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';
import { DEFAULT_PAGE_SIZE, paginate } from '../domain/pagination';

export function usePagination<T>(
  items: readonly T[],
  filterKey: string,
  pageSize = DEFAULT_PAGE_SIZE,
) {
  const [position, setPosition] = useState({ page: 1, filterKey });
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const listTop = useRef(0);
  const result = paginate(items, position.filterKey === filterKey ? position.page : 1, pageSize);
  // Adjust this component's state before commit when a filter changes or live data shrinks.
  if (position.filterKey !== filterKey || position.page !== result.page)
    setPosition({ page: result.page, filterKey });
  return {
    ...result,
    scrollRef,
    onListLayout: (event: LayoutChangeEvent) => {
      listTop.current = event.nativeEvent.layout.y;
    },
    setPage: (page: number) => {
      setPosition({ page, filterKey });
      scrollRef.current?.scrollTo({ y: Math.max(0, listTop.current - 16), animated: true });
    },
  };
}
