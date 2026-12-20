<script lang="ts">
  import {cover,type CoverKind} from './covers'
  let {kind,id}:{kind:CoverKind,id:string}=$props()
</script>
<img data-cover={kind} src={cover(kind,id)} alt="" title="Generated cover · No image available"/>
<style>
  img {display:block;width:100%;height:auto}
</style>
