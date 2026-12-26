// Derived by scripts/contract.mjs (npm run contract): every src/contract/<id>.mjs, in code-unit order.
// Never edited; a stale copy is refused (rule project.algorithm-contract).
import * as m_am_envelope_detector from './am-envelope-detector.mjs';
import * as m_articulation_points from './articulation-points.mjs';
import * as m_avl_tree_sort from './avl-tree-sort.mjs';
import * as m_bayes_update from './bayes-update.mjs';
import * as m_bin_packing from './bin-packing.mjs';
import * as m_binary_insertion_sort from './binary-insertion-sort.mjs';
import * as m_binary_search from './binary-search.mjs';
import * as m_breadth_first_search from './breadth-first-search.mjs';
import * as m_bridges from './bridges.mjs';
import * as m_bubble_sort from './bubble-sort.mjs';
import * as m_cartesian_tree_sort from './cartesian-tree-sort.mjs';
import * as m_ccw_intersection from './ccw-intersection.mjs';
import * as m_cic_decimator from './cic-decimator.mjs';
import * as m_circle_sort from './circle-sort.mjs';
import * as m_civil_days from './civil-days.mjs';
import * as m_comb_sort from './comb-sort.mjs';
import * as m_connected_components from './connected-components.mjs';
import * as m_counting_sort from './counting-sort.mjs';
import * as m_cycle_sort from './cycle-sort.mjs';
import * as m_dag_path_labels from './dag-path-labels.mjs';
import * as m_damerau_levenshtein from './damerau-levenshtein.mjs';
import * as m_de_emphasis from './de-emphasis.mjs';
import * as m_depth_first_search from './depth-first-search.mjs';
import * as m_digital_pll from './digital-pll.mjs';
import * as m_dijkstra from './dijkstra.mjs';
import * as m_direct_digital_synthesis from './direct-digital-synthesis.mjs';
import * as m_direction_optimizing_bfs from './direction-optimizing-bfs.mjs';
import * as m_dominator_tree from './dominator-tree.mjs';
import * as m_double_selection_sort from './double-selection-sort.mjs';
import * as m_dynamic_time_warping from './dynamic-time-warping.mjs';
import * as m_euclid_gcd from './euclid-gcd.mjs';
import * as m_exchange_sort from './exchange-sort.mjs';
import * as m_geofence_margin from './geofence-margin.mjs';
import * as m_gnome_sort from './gnome-sort.mjs';
import * as m_goertzel_algorithm from './goertzel-algorithm.mjs';
import * as m_halfband_decimation from './halfband-decimation.mjs';
import * as m_heapsort from './heapsort.mjs';
import * as m_insertion_sort from './insertion-sort.mjs';
import * as m_interval_cover from './interval-cover.mjs';
import * as m_kahn_waves from './kahn-waves.mjs';
import * as m_kepler_orbits from './kepler-orbits.mjs';
import * as m_knuth_morris_pratt from './knuth-morris-pratt.mjs';
import * as m_library_sort from './library-sort.mjs';
import * as m_longest_common_subsequence from './longest-common-subsequence.mjs';
import * as m_n_queens from './n-queens.mjs';
import * as m_odd_even_sort from './odd-even-sort.mjs';
import * as m_one_euro_filter from './one-euro-filter.mjs';
import * as m_pair_insertion_sort from './pair-insertion-sort.mjs';
import * as m_pcg_random from './pcg-random.mjs';
import * as m_poisson_grid from './poisson-grid.mjs';
import * as m_polyphase_resampler from './polyphase-resampler.mjs';
import * as m_quicksort from './quicksort.mjs';
import * as m_rabin_karp from './rabin-karp.mjs';
import * as m_rds_block_sync from './rds-block-sync.mjs';
import * as m_selection_sort from './selection-sort.mjs';
import * as m_selection from './selection.mjs';
import * as m_shaker_sort from './shaker-sort.mjs';
import * as m_shellsort_knuth from './shellsort-knuth.mjs';
import * as m_shellsort_sedgewick from './shellsort-sedgewick.mjs';
import * as m_sieve_of_eratosthenes from './sieve-of-eratosthenes.mjs';
import * as m_stooge_sort from './stooge-sort.mjs';
import * as m_tarjan_scc from './tarjan-scc.mjs';
import * as m_topological_sort from './topological-sort.mjs';
import * as m_two_way_insertion_sort from './two-way-insertion-sort.mjs';

export const MODULES = {
  'am-envelope-detector.mjs': m_am_envelope_detector,
  'articulation-points.mjs': m_articulation_points,
  'avl-tree-sort.mjs': m_avl_tree_sort,
  'bayes-update.mjs': m_bayes_update,
  'bin-packing.mjs': m_bin_packing,
  'binary-insertion-sort.mjs': m_binary_insertion_sort,
  'binary-search.mjs': m_binary_search,
  'breadth-first-search.mjs': m_breadth_first_search,
  'bridges.mjs': m_bridges,
  'bubble-sort.mjs': m_bubble_sort,
  'cartesian-tree-sort.mjs': m_cartesian_tree_sort,
  'ccw-intersection.mjs': m_ccw_intersection,
  'cic-decimator.mjs': m_cic_decimator,
  'circle-sort.mjs': m_circle_sort,
  'civil-days.mjs': m_civil_days,
  'comb-sort.mjs': m_comb_sort,
  'connected-components.mjs': m_connected_components,
  'counting-sort.mjs': m_counting_sort,
  'cycle-sort.mjs': m_cycle_sort,
  'dag-path-labels.mjs': m_dag_path_labels,
  'damerau-levenshtein.mjs': m_damerau_levenshtein,
  'de-emphasis.mjs': m_de_emphasis,
  'depth-first-search.mjs': m_depth_first_search,
  'digital-pll.mjs': m_digital_pll,
  'dijkstra.mjs': m_dijkstra,
  'direct-digital-synthesis.mjs': m_direct_digital_synthesis,
  'direction-optimizing-bfs.mjs': m_direction_optimizing_bfs,
  'dominator-tree.mjs': m_dominator_tree,
  'double-selection-sort.mjs': m_double_selection_sort,
  'dynamic-time-warping.mjs': m_dynamic_time_warping,
  'euclid-gcd.mjs': m_euclid_gcd,
  'exchange-sort.mjs': m_exchange_sort,
  'geofence-margin.mjs': m_geofence_margin,
  'gnome-sort.mjs': m_gnome_sort,
  'goertzel-algorithm.mjs': m_goertzel_algorithm,
  'halfband-decimation.mjs': m_halfband_decimation,
  'heapsort.mjs': m_heapsort,
  'insertion-sort.mjs': m_insertion_sort,
  'interval-cover.mjs': m_interval_cover,
  'kahn-waves.mjs': m_kahn_waves,
  'kepler-orbits.mjs': m_kepler_orbits,
  'knuth-morris-pratt.mjs': m_knuth_morris_pratt,
  'library-sort.mjs': m_library_sort,
  'longest-common-subsequence.mjs': m_longest_common_subsequence,
  'n-queens.mjs': m_n_queens,
  'odd-even-sort.mjs': m_odd_even_sort,
  'one-euro-filter.mjs': m_one_euro_filter,
  'pair-insertion-sort.mjs': m_pair_insertion_sort,
  'pcg-random.mjs': m_pcg_random,
  'poisson-grid.mjs': m_poisson_grid,
  'polyphase-resampler.mjs': m_polyphase_resampler,
  'quicksort.mjs': m_quicksort,
  'rabin-karp.mjs': m_rabin_karp,
  'rds-block-sync.mjs': m_rds_block_sync,
  'selection-sort.mjs': m_selection_sort,
  'selection.mjs': m_selection,
  'shaker-sort.mjs': m_shaker_sort,
  'shellsort-knuth.mjs': m_shellsort_knuth,
  'shellsort-sedgewick.mjs': m_shellsort_sedgewick,
  'sieve-of-eratosthenes.mjs': m_sieve_of_eratosthenes,
  'stooge-sort.mjs': m_stooge_sort,
  'tarjan-scc.mjs': m_tarjan_scc,
  'topological-sort.mjs': m_topological_sort,
  'two-way-insertion-sort.mjs': m_two_way_insertion_sort,
};
