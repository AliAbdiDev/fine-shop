export interface CategorySelectOption {
  label: string;
  value: string;
}

export interface CategoriesSelectResult {
  isFetched?: boolean;
  options: CategorySelectOption[];
  isLoading: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  onLoadMore: () => void;
}
